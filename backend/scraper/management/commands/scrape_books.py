"""
Django management command to scrape books from books.toscrape.com.

Usage:
    python manage.py scrape_books                  # Scrape all 50 pages
    python manage.py scrape_books --pages 5        # Scrape only 5 pages
    python manage.py scrape_books --no-insights    # Skip AI insight generation
"""

from django.core.management.base import BaseCommand, CommandError
from books.models import Book
from scraper.scraper import BookScraper


class Command(BaseCommand):
    help = 'Scrape books from books.toscrape.com using Selenium'

    def add_arguments(self, parser):
        parser.add_argument(
            '--pages',
            type=int,
            default=50,
            help='Number of pages to scrape (default: 50, max: 50)'
        )
        parser.add_argument(
            '--no-insights',
            action='store_true',
            help='Skip AI insight generation after scraping'
        )
        parser.add_argument(
            '--no-embeddings',
            action='store_true',
            help='Skip embedding generation after scraping'
        )

    def handle(self, *args, **options):
        pages = min(options['pages'], 50)
        self.stdout.write(
            self.style.WARNING(f'\n🚀 Starting book scraper (pages: {pages})...\n')
        )

        # Step 1: Scrape books
        try:
            scraper = BookScraper()
            books_data = scraper.scrape_all_pages(max_pages=pages)
        except Exception as e:
            raise CommandError(f'Scraping failed: {e}')

        # Step 2: Save to database
        created_count = 0
        updated_count = 0
        for book_data in books_data:
            _, created = Book.objects.update_or_create(
                book_url=book_data['book_url'],
                defaults=book_data
            )
            if created:
                created_count += 1
            else:
                updated_count += 1

        self.stdout.write(self.style.SUCCESS(
            f'\n  📚 Database: {created_count} created, {updated_count} updated'
        ))

        # Step 3: Generate AI insights
        if not options['no_insights']:
            self.stdout.write(
                self.style.WARNING('\n  🤖 Generating AI insights...')
            )
            try:
                from ai_engine.insights import InsightGenerator
                generator = InsightGenerator()
                books_without_insights = Book.objects.filter(ai_summary='')
                count = 0
                total = books_without_insights.count()
                for book in books_without_insights:
                    try:
                        generator.generate_all_insights(book)
                        count += 1
                        if count % 10 == 0:
                            self.stdout.write(f'    Insights: {count}/{total}')
                    except Exception as e:
                        self.stderr.write(f'    ⚠️  Insight failed for "{book.title}": {e}')
                self.stdout.write(self.style.SUCCESS(
                    f'  ✅ Generated insights for {count} books'
                ))
            except ImportError as e:
                self.stderr.write(self.style.ERROR(
                    f'  ⚠️  AI engine not available: {e}'
                ))

        # Step 4: Generate embeddings for RAG
        if not options['no_embeddings']:
            self.stdout.write(
                self.style.WARNING('\n  🧠 Generating embeddings for RAG...')
            )
            try:
                from ai_engine.embeddings import EmbeddingManager
                manager = EmbeddingManager()
                manager.index_all_books()
                self.stdout.write(self.style.SUCCESS(
                    '  ✅ Embeddings generated and stored in ChromaDB'
                ))
            except Exception as e:
                self.stderr.write(self.style.ERROR(
                    f'  ⚠️  Embedding generation failed: {e}'
                ))

        self.stdout.write(self.style.SUCCESS(
            f'\n🎉 Done! Total books in database: {Book.objects.count()}\n'
        ))
