import logging
import traceback

from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.pagination import PageNumberPagination
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework.filters import SearchFilter, OrderingFilter
from django.db.models import Count

from .models import Book, ChatHistory
from .serializers import (
    BookListSerializer,
    BookDetailSerializer,
    QuestionSerializer,
    BookUploadSerializer,
    ChatHistorySerializer,
)

logger = logging.getLogger(__name__)


class BookPagination(PageNumberPagination):
    page_size = 20
    page_size_query_param = 'page_size'
    max_page_size = 100


class BookViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Book.objects.all()
    pagination_class = BookPagination
    filter_backends = [DjangoFilterBackend, SearchFilter, OrderingFilter]
    filterset_fields = ['category', 'rating']
    search_fields = ['title', 'description', 'category', 'author']
    ordering_fields = ['price', 'rating', 'title', 'created_at']
    ordering = ['-created_at']

    def get_serializer_class(self):
        if self.action == 'list':
            return BookListSerializer
        return BookDetailSerializer

    def retrieve(self, request, *args, **kwargs):
        instance = self.get_object()

        # if this book has no AI insights yet, generate them in the background
        if not instance.ai_summary:
            import threading

            def generate_on_demand(book_id):
                try:
                    book = Book.objects.get(id=book_id)
                    from ai_engine.insights import InsightGenerator
                    generator = InsightGenerator()
                    generator.generate_all_insights(book)
                except Exception as e:
                    logger.warning(f"On-demand insight generation failed: {e}")

            t = threading.Thread(target=generate_on_demand, args=(instance.id,))
            t.daemon = True
            t.start()

        serializer = self.get_serializer(instance)
        return Response(serializer.data)

    @action(detail=True, methods=['get'], url_path='recommendations')
    def recommendations(self, request, pk=None):
        """Returns similar books using vector search, falls back to same category."""
        book = self.get_object()
        try:
            from ai_engine.embeddings import EmbeddingManager
            manager = EmbeddingManager()
            similar_ids = manager.find_similar_books(book.id, n_results=5)
            similar_books = Book.objects.filter(id__in=similar_ids)
            serializer = BookListSerializer(similar_books, many=True)
            return Response({
                'book': book.title,
                'recommendations': serializer.data,
                'message': f'Books similar to "{book.title}"'
            })
        except Exception as e:
            logger.error(f"Recommendation error: {e}")
            # fallback to same category books
            fallback = Book.objects.filter(category=book.category).exclude(id=book.id)[:5]
            serializer = BookListSerializer(fallback, many=True)
            return Response({
                'book': book.title,
                'recommendations': serializer.data,
                'message': f'Books in the same category ({book.category})',
                'fallback': True
            })

    @action(detail=False, methods=['get'], url_path='categories')
    def categories(self, request):
        cats = (
            Book.objects
            .values('category')
            .annotate(count=Count('id'))
            .order_by('category')
        )
        return Response({'categories': list(cats), 'total': len(cats)})

    @action(detail=False, methods=['post'], url_path='clear')
    def clear(self, request):
        """Wipes all books from the database - useful for resetting."""
        try:
            count = Book.objects.count()
            Book.objects.all().delete()
            return Response({'status': 'success', 'deleted': count, 'message': f'Deleted {count} books.'})
        except Exception as e:
            return Response({'status': 'error', 'message': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    @action(detail=False, methods=['post'], url_path='upload')
    def upload(self, request):
        """Kicks off scraping in a background thread so the request returns immediately."""
        serializer = BookUploadSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        pages = serializer.validated_data['pages']
        generate_insights = serializer.validated_data['generate_insights']

        try:
            import threading

            def run_scraping(pages_to_scrape, do_insights):
                try:
                    from scraper.scraper import BookScraper
                    scraper = BookScraper()

                    # resume from where we left off
                    current_count = Book.objects.count()
                    start_page = (current_count // 20) + 1

                    books_data = scraper.scrape_all_pages(
                        start_page=start_page,
                        num_pages_to_scrape=pages_to_scrape
                    )

                    for book_data in books_data:
                        Book.objects.update_or_create(
                            book_url=book_data['book_url'],
                            defaults=book_data
                        )

                    if do_insights:
                        try:
                            from ai_engine.insights import InsightGenerator
                            generator = InsightGenerator()
                            scraped_urls = [d['book_url'] for d in books_data]
                            new_books = Book.objects.filter(book_url__in=scraped_urls, ai_summary='')
                            for book in new_books:
                                generator.generate_all_insights(book)
                        except Exception as e:
                            logger.warning(f"Insight generation error: {e}")

                    # index everything into chromadb for RAG
                    try:
                        from ai_engine.embeddings import EmbeddingManager
                        EmbeddingManager().index_all_books()
                    except Exception as e:
                        logger.warning(f"Embedding indexing error: {e}")

                except Exception:
                    logger.error(f"Scraping failed: {traceback.format_exc()}")

            t = threading.Thread(target=run_scraping, args=(pages, generate_insights))
            t.daemon = True
            t.start()

            return Response({
                'status': 'success',
                'message': f'Started scraping {pages} page(s) in the background. Refresh in a moment!'
            }, status=status.HTTP_202_ACCEPTED)

        except Exception as e:
            logger.error(f"Scraping startup error: {traceback.format_exc()}")
            return Response({
                'status': 'error',
                'message': str(e),
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    @action(detail=False, methods=['post'], url_path='ask')
    def ask(self, request):
        """RAG Q&A endpoint - searches book embeddings and generates an answer."""
        serializer = QuestionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        question = serializer.validated_data['question']

        try:
            from ai_engine.rag import RAGPipeline
            pipeline = RAGPipeline()
            result = pipeline.answer_question(question)

            # persist to chat history
            chat = ChatHistory.objects.create(
                question=question,
                answer=result['answer'],
                sources=result.get('sources', [])
            )

            return Response({
                'question': question,
                'answer': result['answer'],
                'sources': result.get('sources', []),
                'chat_id': chat.id,
            })

        except Exception as e:
            logger.error(f"RAG error: {traceback.format_exc()}")
            return Response({
                'question': question,
                'answer': f'Something went wrong: {str(e)}',
                'sources': [],
                'error': True
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class ChatHistoryViewSet(viewsets.ReadOnlyModelViewSet):
    """Read-only — entries are created by the /ask/ endpoint."""
    queryset = ChatHistory.objects.all()
    serializer_class = ChatHistorySerializer
    pagination_class = BookPagination
