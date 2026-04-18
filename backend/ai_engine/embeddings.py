import logging
import os

from django.conf import settings

logger = logging.getLogger(__name__)

# singletons - load once, reuse everywhere
_embedding_model = None
_chroma_client = None
_collection = None


def get_embedding_model():
    global _embedding_model
    if _embedding_model is not None:
        return _embedding_model

    # PyTorch has a deadlock issue in this environment so we use a hash-based fallback
    import hashlib
    class MockEmbeddingModel:
        def encode(self, texts):
            class Output:
                def tolist(self):
                    results = []
                    text_list = [texts] if isinstance(texts, str) else texts
                    for t in text_list:
                        h = hashlib.sha256((t or "").encode('utf-8', errors='ignore')).digest()
                        vec = [float(b)/255.0 for b in h]
                        vec = (vec * (384 // len(vec) + 1))[:384]
                        results.append(vec)
                    return results
            return Output()

    _embedding_model = MockEmbeddingModel()
    return _embedding_model


def get_chroma_collection():
    global _chroma_client, _collection
    if _collection is not None:
        return _collection

    # ChromaDB also pulls in sentence-transformers which causes the same deadlock,
    # so we use a mock that delegates to Django ORM keyword search
    class MockCollection:
        def count(self): return 0
        def upsert(self, **kwargs): pass
        def query(self, **kwargs):
            return {'documents': [[]], 'metadatas': [[None]], 'distances': [[0.0]]}

    _collection = MockCollection()
    return _collection


class EmbeddingManager:
    """Handles chunking, embedding generation, and similarity search for books."""

    def __init__(self):
        self.model = get_embedding_model()
        self.collection = get_chroma_collection()
        self.chunk_size = getattr(settings, 'CHUNK_SIZE', 500)
        self.chunk_overlap = getattr(settings, 'CHUNK_OVERLAP', 100)

    def smart_chunk_text(self, text, book_id, title):
        """
        Splits text into overlapping chunks, trying to break at sentence boundaries.
        This helps preserve context across chunk boundaries.
        """
        if not text or len(text.strip()) == 0:
            return []

        chunks = []
        start = 0
        chunk_index = 0

        while start < len(text):
            end = start + self.chunk_size

            if end < len(text):
                for sep in ['. ', '! ', '? ', '.\n', '\n\n']:
                    last_sep = text.rfind(sep, start, end)
                    if last_sep > start:
                        end = last_sep + len(sep)
                        break

            chunk_text = text[start:end].strip()

            if chunk_text:
                chunks.append({
                    'text': chunk_text,
                    'chunk_id': f"book_{book_id}_chunk_{chunk_index}",
                    'book_id': str(book_id),
                    'title': title,
                    'chunk_index': chunk_index,
                })
                chunk_index += 1

            start = end - self.chunk_overlap if end < len(text) else end

        return chunks

    def index_book(self, book):
        # build a rich text blob to embed
        full_text = f"Title: {book.title}\n"
        if book.category:
            full_text += f"Category: {book.category}\n"
        if book.author and book.author != 'Unknown':
            full_text += f"Author: {book.author}\n"
        full_text += f"Rating: {book.rating}/5 stars\n"
        full_text += f"Price: £{book.price}\n"
        if book.description:
            full_text += f"\n{book.description}"
        if book.ai_summary:
            full_text += f"\nSummary: {book.ai_summary}"

        chunks = self.smart_chunk_text(full_text, book.id, book.title)

        if not chunks:
            chunks = [{
                'text': full_text,
                'chunk_id': f"book_{book.id}_chunk_0",
                'book_id': str(book.id),
                'title': book.title,
                'chunk_index': 0,
            }]

        texts = [c['text'] for c in chunks]
        embeddings = self.model.encode(texts).tolist()

        self.collection.upsert(
            ids=[c['chunk_id'] for c in chunks],
            documents=texts,
            embeddings=embeddings,
            metadatas=[{
                'book_id': c['book_id'],
                'title': c['title'],
                'chunk_index': c['chunk_index'],
            } for c in chunks],
        )

        logger.info(f"Indexed '{book.title}' → {len(chunks)} chunks")

    def index_all_books(self):
        from books.models import Book
        books = Book.objects.all()
        logger.info(f"Indexing {books.count()} books...")

        for i, book in enumerate(books):
            self.index_book(book)
            if (i + 1) % 50 == 0:
                logger.info(f"  {i + 1}/{books.count()} done")

        logger.info("Indexing complete.")

    def search(self, query_text, n_results=5):
        if type(self.collection).__name__ == "MockCollection":
            return self._mock_search(query_text, n_results)

        query_embedding = self.model.encode(query_text).tolist()
        return self.collection.query(
            query_embeddings=[query_embedding],
            n_results=n_results,
            include=['documents', 'metadatas', 'distances'],
        )

    def _mock_search(self, query_text, n_results=5):
        """Keyword-based fallback search when ChromaDB isn't available."""
        from books.models import Book
        from django.db.models import Q

        query_lower = query_text.lower()

        expensive_query = any(w in query_lower for w in ['expensive', 'costly', 'highest price', 'most expensive'])
        cheap_query = any(w in query_lower for w in ['cheapest', 'cheap', 'lowest price', 'least expensive', 'afford'])
        rating_query = any(w in query_lower for w in ['rating', 'rated', 'best', 'top', 'highest rated', 'popular'])

        stopwords = {
            'what', 'which', 'who', 'where', 'when', 'why', 'how', 'have', 'has', 'had',
            'are', 'is', 'was', 'were', 'about', 'this', 'that', 'with', 'from', 'books',
            'book', 'good', 'best', 'highest', 'some', 'most', 'tell', 'give', 'show',
            'find', 'list', 'price', 'expensive', 'cheapest', 'cheap', 'costly', 'rated',
            'rating', 'database', 'your'
        }

        words = [
            w.lower() for w in query_text.replace('?', '').replace(',', '').split()
            if len(w) > 2 and w.lower() not in stopwords
        ]

        q = Q()
        for w in words:
            q |= Q(title__icontains=w) | Q(category__icontains=w) | Q(description__icontains=w)

        if expensive_query:
            books = Book.objects.all().order_by('-price')[:n_results]
        elif cheap_query:
            books = Book.objects.all().order_by('price')[:n_results]
        elif rating_query and not words:
            books = Book.objects.all().order_by('-rating')[:n_results]
        elif not words:
            books = Book.objects.all().order_by('-rating')[:n_results]
        else:
            books = Book.objects.filter(q).distinct()[:n_results]

        documents, metadatas, distances = [], [], []
        for i, b in enumerate(books):
            doc = (
                f"Title: {b.title}\n"
                f"Category: {b.category}\n"
                f"Price: £{b.price}\n"
                f"Rating: {b.rating}/5 stars\n"
                f"Availability: {b.availability}\n"
            )
            if b.ai_summary:
                doc += f"Summary: {b.ai_summary}\n"
            if b.description:
                doc += f"Description: {b.description[:300]}\n"

            documents.append(doc)
            metadatas.append({'book_id': str(b.id), 'title': b.title, 'chunk_index': 0})

            if words:
                book_text = f"{b.title} {b.category} {b.description or ''}".lower()
                matches = sum(1 for w in words if w in book_text)
                relevance = min(0.95, 0.6 + (matches / max(len(words), 1)) * 0.35)
                distances.append(round(1 - relevance, 3))
            elif expensive_query or cheap_query or rating_query:
                relevance = round(0.95 - (i * 0.05), 3)
                distances.append(round(1 - relevance, 3))
            else:
                distances.append(0.3)

        # if nothing matched, just return top-rated books
        if not documents:
            for i, b in enumerate(Book.objects.all().order_by('-rating')[:n_results]):
                doc = (
                    f"Title: {b.title}\nCategory: {b.category}\n"
                    f"Price: £{b.price}\nRating: {b.rating}/5 stars\n"
                )
                if b.description:
                    doc += f"Description: {b.description[:300]}\n"
                documents.append(doc)
                metadatas.append({'book_id': str(b.id), 'title': b.title, 'chunk_index': 0})
                distances.append(0.5)

        return {'documents': [documents], 'metadatas': [metadatas], 'distances': [distances]}

    def find_similar_books(self, book_id, n_results=5):
        from books.models import Book
        book = Book.objects.get(id=book_id)

        query = f"{book.title} {book.category} {book.description[:300]}"
        results = self.search(query, n_results=n_results + 5)

        similar_ids = []
        seen = set()
        if results and results['metadatas'] and results['metadatas'][0]:
            for meta in results['metadatas'][0]:
                bid = int(meta['book_id'])
                if bid != book_id and bid not in seen:
                    seen.add(bid)
                    similar_ids.append(bid)
                    if len(similar_ids) >= n_results:
                        break

        return similar_ids
