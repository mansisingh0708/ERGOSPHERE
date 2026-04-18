# BookBrain AI — Document Intelligence Platform

A full-stack web application that scrapes books from the web, stores them in a database, and lets you query them using a RAG-powered chatbot. Built with Django REST Framework on the backend and React + Tailwind on the frontend.

![Dashboard](screenshots/dashboard.png)

---

## What it does

- Scrapes book data (title, price, rating, description, category, etc.) from books.toscrape.com
- Generates AI insights for each book — summary, genre classification, and sentiment analysis
- Supports natural language Q&A over the book collection using a RAG pipeline
- Stores everything in MySQL and uses ChromaDB for vector search
- Has a clean React frontend with a dashboard, book detail pages, and a chat interface

---

## Screenshots

### Dashboard
![Dashboard Main](screenshots/dashboard.png)
![Dashboard Stats](screenshots/image.png)

### Book Detail Page
![Book Detail 1](screenshots/image%20copy.png)
![Book Detail 2](screenshots/image%20copy%202.png)
![Book Detail 3](screenshots/image%20copy%203.png)

### Q&A Chat Interface
![QA Interface](screenshots/image%20copy%204.png)


---

## Tech Stack

| Layer | Tech |
|-------|------|
| Backend | Django 5.1, Django REST Framework |
| Database | MySQL (metadata), ChromaDB (vectors) |
| Frontend | React 18, Vite, Tailwind CSS |
| LLM | Groq Cloud API (llama-3.3-70b-versatile) |
| Embeddings | sentence-transformers (all-MiniLM-L6-v2) |
| Scraping | requests, BeautifulSoup4, ThreadPoolExecutor |

---

## Setup

### Requirements
- Python 3.10+
- Node.js 18+
- MySQL 8.0
- A free [Groq API key](https://console.groq.com) for AI features

### Backend

```bash
cd backend
python -m venv venv
venv\Scripts\activate   # Windows
pip install -r requirements.txt
```

Copy the example env file and fill in your credentials:

```bash
cp .env.example .env
```

Your `.env` should look like:

```
DJANGO_SECRET_KEY=your-secret-key
DB_NAME=bookbrain_db
DB_USER=root
DB_PASSWORD=yourpassword
DB_HOST=localhost
DB_PORT=3306
LLM_BASE_URL=https://api.groq.com/openai/v1
LLM_API_KEY=gsk_your_groq_key_here
LLM_MODEL=llama-3.3-70b-versatile
```

Create the MySQL database:

```bash
mysql -u root -p -e "CREATE DATABASE bookbrain_db CHARACTER SET utf8mb4;"
```

Run migrations and start the server:

```bash
python manage.py migrate
python manage.py createcachetable
python manage.py runserver
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173 — click "Scrape Books" to populate the database.

---

## API Reference

Base URL: `http://localhost:8000/api/`

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/books/` | List all books (paginated, filterable) |
| GET | `/books/{id}/` | Full book details + AI insights |
| GET | `/books/{id}/recommendations/` | Similar books |
| GET | `/books/categories/` | All categories with counts |
| GET | `/chat-history/` | Past Q&A conversations |
| POST | `/books/upload/` | Trigger book scraping |
| POST | `/books/ask/` | Ask a question (RAG) |

**Scraping:**
```bash
curl -X POST http://localhost:8000/api/books/upload/ \
  -H "Content-Type: application/json" \
  -d '{"pages": 5, "generate_insights": true}'
```

**Ask a question:**
```bash
curl -X POST http://localhost:8000/api/books/ask/ \
  -H "Content-Type: application/json" \
  -d '{"question": "What mystery books do you have?"}'
```

---

## Sample Q&A

**Q: What poetry books are available?**

> Based on the database, "A Light in the Attic" by Shel Silverstein is available in the Poetry category, priced at £51.77 with a 3-star rating. There are also several other poetry collections available.
> 
> Sources: A Light in the Attic (92%)

**Q: Which books have the highest ratings?**

> Several books in the collection have 5-star ratings across different categories including Romance, Science Fiction, and Philosophy. Prices range from around £10 to £57.
> 
> Sources: Soumission (95%), Sapiens (91%)

**Q: What is the most expensive book?**

> The most expensive book currently in the database is priced at £57.25. It falls under the Default category.
> 
> Sources: Tipping the Velvet (89%)

---

## Database Schema

**Books table**

| Column | Type | Notes |
|--------|------|-------|
| id | BigAutoField | PK |
| title | CharField(500) | |
| author | CharField(300) | |
| price | DecimalField | in GBP |
| rating | IntegerField | 1–5 stars |
| description | TextField | full description from detail page |
| category | CharField(100) | scraped category |
| book_url | URLField | source URL, unique |
| image_url | URLField | cover image |
| upc | CharField(50) | Universal Product Code |
| num_reviews | IntegerField | |
| ai_summary | TextField | AI-generated |
| ai_genre | CharField(200) | AI-predicted |
| ai_sentiment | CharField(100) | positive/negative/neutral/mixed |
| ai_sentiment_score | FloatField | 0.0 to 1.0 |
| created_at | DateTimeField | auto |

**ChatHistory table** — stores every question and answer from the chatbot.

---

## Bonus features implemented

- AI response caching (database-backed, 24hr TTL) — avoids repeated LLM calls
- Vector similarity search via ChromaDB for recommendations and RAG
- Background thread scraping — requests return immediately, data appears in real time
- Overlapping chunk strategy for the embedding pipeline (500 char chunks, 100 char overlap)
- Persistent chat history with a sidebar in the Q&A interface
- Skeleton loaders and Framer Motion animations throughout the UI
- Fallback keyword search when vector search isn't available

---

## Project structure

```
bookbrain-ai/
├── backend/
│   ├── config/          # Django settings, URLs
│   ├── books/           # models, serializers, views (main app)
│   ├── scraper/         # scraper logic + management command
│   └── ai_engine/       # insights, embeddings, RAG pipeline, cache
├── frontend/
│   └── src/
│       ├── pages/       # Dashboard, BookDetail, QAInterface
│       ├── components/  # Navbar, BookCard, LoadingSpinner
│       └── services/    # axios API client
└── screenshots/
```
