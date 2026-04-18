from rest_framework import serializers
from .models import Book, ChatHistory


class BookListSerializer(serializers.ModelSerializer):
    """Compact serializer used for the dashboard grid."""
    star_display = serializers.ReadOnlyField()

    class Meta:
        model = Book
        fields = [
            'id', 'title', 'author', 'price', 'rating', 'star_display',
            'category', 'availability', 'image_url', 'book_url',
            'num_reviews', 'ai_genre', 'created_at',
        ]


class BookDetailSerializer(serializers.ModelSerializer):
    """Full serializer including AI insight fields."""
    star_display = serializers.ReadOnlyField()

    class Meta:
        model = Book
        fields = '__all__'


class QuestionSerializer(serializers.Serializer):
    question = serializers.CharField(max_length=1000)


class BookUploadSerializer(serializers.Serializer):
    pages = serializers.IntegerField(default=50, min_value=1, max_value=50)
    generate_insights = serializers.BooleanField(default=True)


class ChatHistorySerializer(serializers.ModelSerializer):
    class Meta:
        model = ChatHistory
        fields = ['id', 'question', 'answer', 'sources', 'created_at']
        read_only_fields = ['id', 'created_at']
