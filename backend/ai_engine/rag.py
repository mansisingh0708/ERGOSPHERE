import logging

from django.conf import settings

from .embeddings import EmbeddingManager
from .insights import get_llm_client
from .cache import CacheManager

logger = logging.getLogger(__name__)


class RAGPipeline:
    """
    RAG pipeline - takes a question, finds relevant book chunks,
    and generates an answer using the LLM.
    """

    def __init__(self):
        self.embedding_manager = EmbeddingManager()
        self.cache = CacheManager()

    def answer_question(self, question, n_chunks=1):
        # cache check so repeated questions don't hit the API again
        import hashlib
        cache_key = hashlib.md5(question.encode()).hexdigest()
        cached = self.cache.get(cache_key, 'rag_answer')
        if cached:
            import json
            try:
                return json.loads(cached)
            except Exception:
                pass

        # search chromadb for relevant chunks
        search_results = self.embedding_manager.search(question, n_results=n_chunks)

        context, sources = self._build_context(search_results)

        if not context:
            return {
                'answer': "I couldn't find any relevant information in the book database. "
                          "Please make sure books have been scraped and indexed first.",
                'sources': [],
                'context_used': '',
            }

        answer = self._generate_answer(question, context, sources)

        result = {
            'answer': answer,
            'sources': sources,
            'context_used': context[:500] + '...' if len(context) > 500 else context,
        }

        # cache for 1 hour
        import json
        self.cache.set(cache_key, 'rag_answer', json.dumps(result), ttl=3600)

        return result

    def _build_context(self, search_results):
        if (not search_results
                or not search_results.get('documents')
                or not search_results['documents'][0]):
            return '', []

        documents = search_results['documents'][0]
        metadatas = search_results['metadatas'][0]
        distances = search_results.get('distances', [[]])[0]

        context_parts = []
        sources = []
        seen_books = set()

        for i, (doc, meta) in enumerate(zip(documents, metadatas)):
            book_title = meta.get('title', 'Unknown')
            book_id = meta.get('book_id', '')

            context_parts.append(f"[Source: {book_title}]\n{doc}\n")

            if book_id not in seen_books:
                seen_books.add(book_id)
                relevance = round(1 - distances[i], 3) if i < len(distances) else 0
                sources.append({
                    'title': book_title,
                    'book_id': int(book_id) if book_id else None,
                    'relevance': relevance,
                })

        context = "\n---\n".join(context_parts)
        return context, sources

    def _generate_answer(self, question, context, sources):
        source_titles = ', '.join([s['title'] for s in sources])

        system_prompt = (
            "You are BookBrain AI, an intelligent assistant that answers questions "
            "about books. You have access to a database of books and their details. "
            "Always cite your sources by mentioning the book titles. "
            "If the context doesn't contain enough information, say so honestly. "
            "Keep your answers concise but informative (2-3 sentences)."
        )

        user_prompt = (
            f"Based on the following book information, answer the user's question.\n\n"
            f"=== BOOK CONTEXT ===\n{context}\n\n"
            f"=== AVAILABLE SOURCES ===\n{source_titles}\n\n"
            f"=== USER QUESTION ===\n{question}\n\n"
            f"Provide a helpful answer with source citations:"
        )

        try:
            client = get_llm_client()
            resp = client.chat.completions.create(
                model=settings.LLM_MODEL,
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt},
                ],
                temperature=0.5,
                max_tokens=150,
            )
            return resp.choices[0].message.content.strip()
        except Exception as e:
            logger.error(f"LLM call failed: {e}")
            # basic fallback so we still return something useful
            fallback = "Based on the books in our database, here's what I found:\n\n"
            for source in sources:
                fallback += f"• **{source['title']}** (relevance: {source['relevance']})\n"
            fallback += f"\n(AI error: {e} — check your Groq API key in .env)"
            return fallback
