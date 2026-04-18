"""
Root URL configuration for BookBrain platform.
All API endpoints are nested under /api/ prefix.
"""

from django.contrib import admin
from django.urls import path, include

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/', include('books.urls')),
]
