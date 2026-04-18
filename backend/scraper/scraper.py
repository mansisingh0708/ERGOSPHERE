import logging
import re
from concurrent.futures import ThreadPoolExecutor, as_completed
from urllib.parse import urljoin

import requests
from bs4 import BeautifulSoup

logger = logging.getLogger(__name__)

BASE_URL = 'https://books.toscrape.com'

RATING_MAP = {'One': 1, 'Two': 2, 'Three': 3, 'Four': 4, 'Five': 5}

# shared session so we reuse connections
SESSION = requests.Session()
SESSION.headers.update({
    'User-Agent': (
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) '
        'AppleWebKit/537.36 (KHTML, like Gecko) '
        'Chrome/120.0.0.0 Safari/537.36'
    )
})


class BookScraper:
    """Scrapes book data from books.toscrape.com using requests + BeautifulSoup."""

    def __init__(self):
        self.session = SESSION

    def _get_page(self, url):
        response = self.session.get(url, timeout=15)
        response.raise_for_status()
        return BeautifulSoup(response.text, 'html.parser')

    def scrape_all_pages(self, start_page=1, num_pages_to_scrape=50):
        all_books = []

        page = start_page
        max_page = start_page + num_pages_to_scrape - 1
        current_url = f'{BASE_URL}/catalogue/page-{page}.html'

        while page <= max_page:
            logger.info(f"Scraping page {page}/{max_page}...")
            print(f"  📖 Scraping page {page}/{max_page}...")

            try:
                soup = self._get_page(current_url)
            except requests.RequestException as e:
                logger.error(f"Failed to fetch page {page}: {e}")
                break

            # Extract books from current page
            book_elements = soup.select('article.product_pod')
            if not book_elements:
                logger.info(f"No books found on page {page}. Stopping.")
                break

            for element in book_elements:
                try:
                    book_data = self._extract_book_from_listing(element, current_url)
                    if book_data:
                        all_books.append(book_data)
                except Exception as e:
                    logger.warning(f"Error extracting book: {e}")
                    continue

            # Check for 'next' button to navigate to next page
            next_li = soup.select_one('li.next > a')
            if next_li and next_li.get('href'):
                # Resolve relative URL against the current page URL
                current_url = urljoin(current_url, next_li['href'])
                page += 1
            else:
                logger.info(f"No more pages. Stopped at page {page}.")
                break

        # Now scrape detail pages concurrently for full descriptions
        logger.info(f"Scraping detail pages for {len(all_books)} books...")
        print(f"  🔍 Scraping detail pages for {len(all_books)} books...")

        self._scrape_all_detail_pages(all_books)

        logger.info(f"Scraping complete! Books scraped this session: {len(all_books)}")
        print(f"  ✅ Scraping complete! Books scraped this session: {len(all_books)}")
        return all_books

    def _scrape_all_detail_pages(self, all_books):
        """
        Scrape detail pages for all books using a thread pool for speed.

        Args:
            all_books: List of book dicts (mutated in place with detail data)
        """
        def _fetch_detail(index_book):
            idx, book = index_book
            try:
                detail_data = self._scrape_detail_page(book['book_url'])
                return idx, detail_data
            except Exception as e:
                logger.warning(f"Error scraping detail for {book['title']}: {e}")
                return idx, {}

        # Use up to 10 threads for parallel detail-page fetching
        with ThreadPoolExecutor(max_workers=10) as executor:
            futures = executor.map(_fetch_detail, enumerate(all_books))
            done = 0
            for idx, detail_data in futures:
                all_books[idx].update(detail_data)
                done += 1
                if done % 100 == 0:
                    print(f"    Detail pages: {done}/{len(all_books)}")

    def _extract_book_from_listing(self, element, page_url):
        """
        Extract book data from a listing page product card.

        Args:
            element: BeautifulSoup Tag for article.product_pod
            page_url: URL of the current listing page (for resolving relative URLs)

        Returns:
            dict: Book data with title, price, rating, image_url, book_url
        """
        # Title — from the <a> tag inside <h3>
        title_tag = element.select_one('h3 > a')
        if not title_tag:
            return None

        title = title_tag.get('title', title_tag.text.strip())
        relative_url = title_tag.get('href', '')
        # Resolve relative URL to absolute
        book_url = urljoin(page_url, relative_url)

        # Price — strip the pound symbol
        price_tag = element.select_one('p.price_color')
        price_text = price_tag.text if price_tag else '0'
        price = float(re.sub(r'[^\d.]', '', price_text))

        # Star rating — extracted from CSS class (e.g., "star-rating Three")
        rating_tag = element.select_one('p.star-rating')
        rating = 0
        if rating_tag:
            for cls in rating_tag.get('class', []):
                if cls in RATING_MAP:
                    rating = RATING_MAP[cls]
                    break

        # Availability
        avail_tag = element.select_one('p.instock')
        availability = avail_tag.text.strip() if avail_tag else ''

        # Image URL
        img_tag = element.select_one('img.thumbnail')
        image_url = ''
        if img_tag:
            src = img_tag.get('src', '')
            image_url = urljoin(page_url, src)

        return {
            'title': title,
            'price': price,
            'rating': rating,
            'availability': availability,
            'image_url': image_url,
            'book_url': book_url,
            'description': '',
            'category': '',
            'upc': '',
            'author': 'Unknown',
            'num_reviews': 0,
        }

    def _scrape_detail_page(self, url):
        """
        Scrape the detail page for a specific book.

        Args:
            url: Full URL of the book's detail page

        Returns:
            dict: Additional book data (description, category, UPC, num_reviews)
        """
        soup = self._get_page(url)
        data = {}

        # Description — from <div id="product_description"> sibling <p>
        desc_header = soup.find('div', id='product_description')
        if desc_header:
            desc_p = desc_header.find_next_sibling('p')
            if desc_p:
                data['description'] = desc_p.text.strip()
            else:
                data['description'] = ''
        else:
            data['description'] = ''

        # Category — from breadcrumb navigation (3rd item)
        breadcrumbs = soup.select('ul.breadcrumb > li')
        if len(breadcrumbs) >= 3:
            cat_link = breadcrumbs[2].select_one('a')
            data['category'] = cat_link.text.strip() if cat_link else breadcrumbs[2].text.strip()
        else:
            data['category'] = 'Uncategorized'

        # Product information table (UPC, number of reviews, etc.)
        rows = soup.select('table.table-striped tr')
        for row in rows:
            th = row.select_one('th')
            td = row.select_one('td')
            if th and td:
                header = th.text.strip()
                value = td.text.strip()

                if header == 'UPC':
                    data['upc'] = value
                elif header == 'Number of reviews':
                    try:
                        data['num_reviews'] = int(value)
                    except ValueError:
                        data['num_reviews'] = 0

        return data
