"""
Django admin configuration for Book and ChatHistory models.
Provides a convenient admin interface for managing scraped books.
"""

from django.contrib import admin
from .models import Book, ChatHistory


@admin.register(Book)
class BookAdmin(admin.ModelAdmin):
    """Admin interface for Book model with search and filtering."""
    list_display = ('title', 'category', 'rating', 'price', 'availability', 'created_at')
    list_filter = ('category', 'rating', 'ai_sentiment')
    search_fields = ('title', 'description', 'category')
    readonly_fields = ('created_at', 'updated_at')
    list_per_page = 25


@admin.register(ChatHistory)
class ChatHistoryAdmin(admin.ModelAdmin):
    """Admin interface for ChatHistory model."""
    list_display = ('short_question', 'created_at')
    readonly_fields = ('created_at',)
    list_per_page = 25

    def short_question(self, obj):
        """Truncate question for list display."""
        return obj.question[:100] + '...' if len(obj.question) > 100 else obj.question
    short_question.short_description = 'Question'
