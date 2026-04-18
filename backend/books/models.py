from django.db import models


class Book(models.Model):
    # scraped fields
    title = models.CharField(max_length=500, db_index=True)
    author = models.CharField(max_length=300, default='Unknown')
    price = models.DecimalField(max_digits=10, decimal_places=2)
    rating = models.IntegerField(default=0, help_text='Star rating 1-5')
    description = models.TextField(blank=True)
    availability = models.CharField(max_length=100, blank=True)
    category = models.CharField(max_length=100, db_index=True)
    book_url = models.URLField(max_length=500, unique=True)
    image_url = models.URLField(max_length=500, blank=True)
    upc = models.CharField(max_length=50, blank=True)
    num_reviews = models.IntegerField(default=0)

    # AI-generated fields
    ai_summary = models.TextField(blank=True, help_text='AI-generated short summary of the book')
    ai_genre = models.CharField(max_length=200, blank=True, help_text='AI-predicted genre classification')
    ai_sentiment = models.CharField(max_length=100, blank=True, help_text='Sentiment analysis result (positive/negative/neutral)')
    ai_sentiment_score = models.FloatField(null=True, blank=True, help_text='Sentiment confidence score (0.0 to 1.0)')

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.title} ({self.category})"

    @property
    def star_display(self):
        return '★' * self.rating + '☆' * (5 - self.rating)


class ChatHistory(models.Model):
    """Stores every question/answer pair from the RAG chatbot."""
    question = models.TextField()
    answer = models.TextField()
    sources = models.JSONField(default=list)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"Q: {self.question[:80]}"
