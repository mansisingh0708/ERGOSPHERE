"""
URL routing for the BookBrain API.

All endpoints are prefixed with /api/ (configured in config/urls.py).
"""

from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import BookViewSet, ChatHistoryViewSet

# DRF router auto-generates URL patterns for ViewSets
router = DefaultRouter()
router.register(r'books', BookViewSet, basename='book')
router.register(r'chat-history', ChatHistoryViewSet, basename='chathistory')

urlpatterns = [
    path('', include(router.urls)),
]
