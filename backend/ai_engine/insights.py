import logging
import json

from openai import OpenAI
from django.conf import settings

from .cache import CacheManager

logger = logging.getLogger(__name__)

# keep one client alive for the whole process
_client = None


def get_llm_client():
    global _client
    if _client is None:
        import httpx
        _client = OpenAI(
            base_url=settings.LLM_BASE_URL,
            api_key=settings.LLM_API_KEY,
            http_client=httpx.Client(timeout=30.0)
        )
    return _client


def _call_llm(prompt, system_message="You are a helpful book analysis assistant.", max_tokens=200):
    # using groq so this is fast, no need for threads
    try:
        client = get_llm_client()
        response = client.chat.completions.create(
            model=settings.LLM_MODEL,
            messages=[
                {"role": "system", "content": system_message},
                {"role": "user", "content": prompt},
            ],
            temperature=0.7,
            max_tokens=max_tokens,
        )
        return response.choices[0].message.content.strip()
    except Exception as e:
        logger.error(f"LLM call failed: {e}")
        raise RuntimeError(f"LLM call failed: {e}")


class InsightGenerator:
    """Handles AI insight generation for books - summary, genre, and sentiment."""

    def __init__(self):
        self.cache = CacheManager()

    def generate_all_insights(self, book):
        # check cache first to avoid extra API calls
        cached_summary = self.cache.get(book.id, 'summary')
        cached_genre = self.cache.get(book.id, 'genre')
        cached_sentiment = self.cache.get(book.id, 'sentiment')

        if cached_summary and cached_genre and cached_sentiment:
            book.ai_summary = cached_summary
            book.ai_genre = cached_genre
            try:
                sent = json.loads(cached_sentiment)
                book.ai_sentiment = sent.get('sentiment', 'neutral')
                book.ai_sentiment_score = sent.get('score', 0.5)
            except Exception:
                book.ai_sentiment = 'neutral'
                book.ai_sentiment_score = 0.5
            book.save()
            return

        # no description = no useful insights
        if not book.description:
            book.ai_summary = f"{book.title} is a {book.category} book priced at £{book.price}."
            book.ai_genre = book.category
            book.ai_sentiment = 'neutral'
            book.ai_sentiment_score = 0.5
            self.cache.set(book.id, 'summary', book.ai_summary)
            self.cache.set(book.id, 'genre', book.ai_genre)
            self.cache.set(book.id, 'sentiment', json.dumps({'sentiment': 'neutral', 'score': 0.5}))
            book.save()
            return

        # one combined call for all 3 insights - faster and cheaper
        prompt = (
            f"Analyze this book and respond ONLY with valid JSON, no other text.\n\n"
            f"Title: {book.title}\n"
            f"Category: {book.category}\n"
            f"Rating: {book.rating}/5\n"
            f"Description: {book.description[:500]}\n\n"
            f"Respond in this exact JSON format:\n"
            f'{{"summary": "2-3 sentence summary (do NOT copy the description word for word)", "genre": "genre1, genre2", "sentiment": "positive/negative/neutral/mixed", "score": 0.75}}'
        )

        try:
            response = _call_llm(prompt, max_tokens=200)

            # sometimes the model wraps json in markdown, strip it out
            json_str = response
            if '{' in response:
                json_str = response[response.index('{'):response.rindex('}') + 1]
            result = json.loads(json_str)

            book.ai_summary = result.get('summary', f"A {book.category} book titled '{book.title}'.")
            book.ai_genre = result.get('genre', book.category)
            book.ai_sentiment = result.get('sentiment', 'neutral')
            book.ai_sentiment_score = float(result.get('score', 0.5))
            book.ai_sentiment_score = max(0.0, min(1.0, book.ai_sentiment_score))

            self.cache.set(book.id, 'summary', book.ai_summary)
            self.cache.set(book.id, 'genre', book.ai_genre)
            self.cache.set(book.id, 'sentiment', json.dumps({
                'sentiment': book.ai_sentiment,
                'score': book.ai_sentiment_score
            }))

        except Exception as e:
            logger.warning(f"Insight generation failed for '{book.title}': {e}")
            # fallback so the book still gets some data
            book.ai_summary = f"'{book.title}' is a {book.category} book rated {book.rating}/5 stars, priced at £{book.price}."
            book.ai_genre = book.category
            rating = book.rating or 3
            book.ai_sentiment = 'positive' if rating >= 4 else ('negative' if rating <= 2 else 'neutral')
            book.ai_sentiment_score = round(rating / 5.0, 2)

        book.save()
        logger.info(f"Insights done for: {book.title}")

    def generate_summary(self, book):
        cached = self.cache.get(book.id, 'summary')
        if cached:
            return cached

        if not book.description:
            summary = f"{book.title} is a {book.category} book priced at £{book.price}."
            self.cache.set(book.id, 'summary', summary)
            return summary

        prompt = (
            f"Write a concise 2-3 sentence summary for this book.\n\n"
            f"Title: {book.title}\n"
            f"Category: {book.category}\n"
            f"Description: {book.description[:800]}\n\n"
            f"Summary:"
        )

        try:
            summary = _call_llm(prompt, max_tokens=100)
            self.cache.set(book.id, 'summary', summary)
            return summary
        except Exception as e:
            logger.warning(f"Summary failed for {book.title}: {e}")
            return f"A {book.category} book titled '{book.title}' rated {book.rating}/5 stars."

    def classify_genre(self, book):
        cached = self.cache.get(book.id, 'genre')
        if cached:
            return cached

        if not book.description:
            self.cache.set(book.id, 'genre', book.category)
            return book.category

        prompt = (
            f"Classify this book into 1-3 specific genres. "
            f"Return ONLY the genre names separated by commas, nothing else.\n\n"
            f"Title: {book.title}\n"
            f"Category: {book.category}\n"
            f"Description: {book.description[:800]}\n\n"
            f"Genres:"
        )

        try:
            genre = _call_llm(prompt, max_tokens=25)
            genre = genre.strip().strip('"').strip("'")
            self.cache.set(book.id, 'genre', genre)
            return genre
        except Exception:
            return book.category

    def analyze_sentiment(self, book):
        cached = self.cache.get(book.id, 'sentiment')
        if cached:
            try:
                return json.loads(cached)
            except json.JSONDecodeError:
                pass

        if not book.description:
            result = {'sentiment': 'neutral', 'score': 0.5}
            self.cache.set(book.id, 'sentiment', json.dumps(result))
            return result

        prompt = (
            f"Analyze the sentiment of this book description. "
            f"Respond ONLY in this exact JSON format:\n"
            f'{{"sentiment": "positive/negative/neutral/mixed", "score": 0.0-1.0}}\n\n'
            f"Description: {book.description[:800]}\n\n"
            f"JSON response:"
        )

        try:
            response = _call_llm(prompt, max_tokens=25)
            json_match = response
            if '{' in response:
                json_match = response[response.index('{'):response.rindex('}') + 1]
            result = json.loads(json_match)

            if 'sentiment' not in result:
                result['sentiment'] = 'neutral'
            if 'score' not in result:
                result['score'] = 0.5

            self.cache.set(book.id, 'sentiment', json.dumps(result))
            return result
        except Exception:
            result = {'sentiment': 'neutral', 'score': 0.5}
            self.cache.set(book.id, 'sentiment', json.dumps(result))
            return result
