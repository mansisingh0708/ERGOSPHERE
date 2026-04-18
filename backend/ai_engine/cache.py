import hashlib
import logging

from django.core.cache import cache

logger = logging.getLogger(__name__)


class CacheManager:
    """
    Simple cache wrapper for AI-generated insights.
    Avoids hitting the LLM API again for the same book.
    Cache expires after 24 hours.
    """

    DEFAULT_TTL = 86400  # 24 hours

    @staticmethod
    def _make_key(book_id, insight_type):
        raw = f"bookbrain:{book_id}:{insight_type}"
        return hashlib.md5(raw.encode()).hexdigest()

    def get(self, book_id, insight_type):
        key = self._make_key(book_id, insight_type)
        return cache.get(key)

    def set(self, book_id, insight_type, value, ttl=None):
        key = self._make_key(book_id, insight_type)
        cache.set(key, value, ttl or self.DEFAULT_TTL)

    def invalidate(self, book_id, insight_type=None):
        if insight_type:
            cache.delete(self._make_key(book_id, insight_type))
        else:
            for itype in ['summary', 'genre', 'sentiment', 'recommendation']:
                cache.delete(self._make_key(book_id, itype))
