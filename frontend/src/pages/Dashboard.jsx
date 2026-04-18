/**
 * Dashboard Page — Book Listing
 *
 * Main page displaying all scraped books in a responsive grid.
 * Features:
 * - Search bar with real-time filtering
 * - Category filter sidebar/dropdown
 * - Star rating filter
 * - Pagination controls
 * - "Scrape Books" button to trigger data collection
 * - Loading skeletons during data fetch
 */

import { useState, useEffect, useCallback } from 'react'
import { motion } from 'framer-motion'
import {
  HiOutlineMagnifyingGlass, HiOutlineFunnel, HiOutlineArrowPath,
  HiOutlineChevronLeft, HiOutlineChevronRight, HiOutlineSparkles,
  HiOutlineBookOpen
} from 'react-icons/hi2'
import BookCard from '../components/BookCard'
import { SkeletonGrid, PageLoader } from '../components/LoadingSpinner'
import { fetchBooks, fetchCategories, uploadBooks } from '../services/api'

export default function Dashboard() {
  // ─── State ─────────────────────────────────────────────────
  const [books, setBooks] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [scraping, setScraping] = useState(false)
  const [scrapeStatus, setScrapeStatus] = useState(null)
  const [error, setError] = useState(null)

  // Filters
  const [search, setSearch] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('')
  const [selectedRating, setSelectedRating] = useState('')
  const [ordering, setOrdering] = useState('-created_at')

  // Pagination
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [totalBooks, setTotalBooks] = useState(0)

  // ─── Fetch Books ───────────────────────────────────────────
  const loadBooks = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const params = { page, ordering }
      if (search) params.search = search
      if (selectedCategory) params.category = selectedCategory
      if (selectedRating) params.rating = selectedRating

      const response = await fetchBooks(params)
      setBooks(response.data.results || [])
      setTotalBooks(response.data.count || 0)
      setTotalPages(Math.ceil((response.data.count || 0) / 20))
    } catch (err) {
      setError('Failed to load books. Make sure the Django backend is running on port 8000.')
      console.error('Fetch error:', err)
    } finally {
      setLoading(false)
    }
  }, [page, search, selectedCategory, selectedRating, ordering])

  // ─── Fetch Categories ──────────────────────────────────────
  const loadCategories = async () => {
    try {
      const response = await fetchCategories()
      setCategories(response.data.categories || [])
    } catch (err) {
      console.error('Categories fetch error:', err)
    }
  }

  useEffect(() => {
    loadBooks()
  }, [loadBooks])

  useEffect(() => {
    loadCategories()
  }, [])

  // Reset to page 1 when filters change
  useEffect(() => {
    setPage(1)
  }, [search, selectedCategory, selectedRating, ordering])

  // ─── Scraping Handler ──────────────────────────────────────
  const handleScrape = async () => {
    const pagesInput = window.prompt(
      "How many additional pages of books would you like to scrape? (1 to 50)\n\n" +
      "Tip: 1 page = 20 books. The scraper will automatically resume from where you left off.\n" +
      "Scraping large amounts of pages can take a few minutes.", 
      "2"
    );
    
    if (!pagesInput) return; // User cancelled
    
    const pages = parseInt(pagesInput, 10);
    if (isNaN(pages) || pages < 1 || pages > 50) {
      alert("Please enter a valid number between 1 and 50.");
      return;
    }

    setScraping(true)
    setScrapeStatus(null)
    try {
      const response = await uploadBooks(pages, true)
      setScrapeStatus({
        type: 'success',
        message: response.data.message,
        details: `${response.data.books_created} new books added, ${response.data.insights_generated} insights generated`
      })
      loadBooks()
      loadCategories()
    } catch (err) {
      setScrapeStatus({
        type: 'error',
        message: err.response?.data?.message || 'Scraping failed (Connection Timeout)',
        details: 'The browser stopped waiting, but the server is likely still downloading books in the background. Refresh the page shortly!'
      })
    } finally {
      setScraping(false)
    }
  }

  // ─── Search with debounce ─────────────────────────────────
  const [searchInput, setSearchInput] = useState('')
  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput), 400)
    return () => clearTimeout(timer)
  }, [searchInput])

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5 }}
    >
      {/* ─── Page Header ───────────────────────────────────── */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl md:text-4xl font-bold">
            <span className="gradient-text">Book Library</span>
          </h1>
          <p className="text-gray-500 mt-1">
            {totalBooks > 0
              ? `${totalBooks} books in the intelligence database`
              : 'No books yet — click "Scrape Books" to get started'
            }
          </p>
        </div>

        {/* Scrape Button */}
        <button
          onClick={handleScrape}
          disabled={scraping}
          id="scrape-books-btn"
          className={`flex items-center gap-2 px-6 py-3 rounded-xl font-semibold text-sm
                     transition-all duration-300 shadow-lg
                     ${scraping
                       ? 'bg-brand-600/50 text-brand-300 cursor-wait'
                       : 'bg-gradient-to-r from-brand-600 to-brand-500 text-white hover:shadow-brand-500/30 hover:scale-105'
                     }`}
        >
          <HiOutlineArrowPath className={`w-5 h-5 ${scraping ? 'animate-spin' : ''}`} />
          {scraping ? 'Scraping books...' : 'Scrape Books'}
        </button>
      </div>

      {/* ─── Scrape Status Banner ──────────────────────────── */}
      {scrapeStatus && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className={`mb-6 p-4 rounded-xl border ${
            scrapeStatus.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
          }`}
        >
          <p className="font-semibold">{scrapeStatus.message}</p>
          <p className="text-sm opacity-75 mt-1">{scrapeStatus.details}</p>
        </motion.div>
      )}

      {/* ─── Filters Bar ───────────────────────────────────── */}
      <div className="glass-card p-4 mb-6">
        <div className="flex flex-col md:flex-row gap-3">
          {/* Search Input */}
          <div className="relative flex-1">
            <HiOutlineMagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
            <input
              type="text"
              placeholder="Search books by title, description, or category..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              id="search-input"
              className="w-full pl-10 pr-4 py-2.5 bg-surface-hover/50 border border-surface-border/50
                         rounded-xl text-sm text-gray-200 placeholder-gray-500
                         focus:outline-none focus:border-brand-500/50 focus:ring-1 focus:ring-brand-500/25
                         transition-all duration-200"
            />
          </div>

          {/* Category Filter */}
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            id="category-filter"
            className="px-4 py-2.5 bg-surface-hover/50 border border-surface-border/50
                       rounded-xl text-sm text-gray-300 focus:outline-none
                       focus:border-brand-500/50 transition-all duration-200 min-w-[160px]"
          >
            <option value="">All Categories</option>
            {categories.map(cat => (
              <option key={cat.category} value={cat.category}>
                {cat.category} ({cat.count})
              </option>
            ))}
          </select>

          {/* Rating Filter */}
          <select
            value={selectedRating}
            onChange={(e) => setSelectedRating(e.target.value)}
            id="rating-filter"
            className="px-4 py-2.5 bg-surface-hover/50 border border-surface-border/50
                       rounded-xl text-sm text-gray-300 focus:outline-none
                       focus:border-brand-500/50 transition-all duration-200 min-w-[130px]"
          >
            <option value="">All Ratings</option>
            {[5, 4, 3, 2, 1].map(r => (
              <option key={r} value={r}>{'★'.repeat(r) + '☆'.repeat(5-r)}</option>
            ))}
          </select>

          {/* Sort Order */}
          <select
            value={ordering}
            onChange={(e) => setOrdering(e.target.value)}
            id="sort-order"
            className="px-4 py-2.5 bg-surface-hover/50 border border-surface-border/50
                       rounded-xl text-sm text-gray-300 focus:outline-none
                       focus:border-brand-500/50 transition-all duration-200 min-w-[140px]"
          >
            <option value="-created_at">Newest First</option>
            <option value="created_at">Oldest First</option>
            <option value="-rating">Highest Rated</option>
            <option value="price">Price: Low → High</option>
            <option value="-price">Price: High → Low</option>
            <option value="title">Title A→Z</option>
          </select>
        </div>
      </div>

      {/* ─── Error State ───────────────────────────────────── */}
      {error && (
        <div className="text-center py-16">
          <div className="text-5xl mb-4">⚠️</div>
          <h2 className="text-xl font-semibold text-gray-300 mb-2">Connection Error</h2>
          <p className="text-gray-500 max-w-md mx-auto">{error}</p>
          <button
            onClick={loadBooks}
            className="mt-4 px-6 py-2 bg-brand-600 text-white rounded-xl text-sm
                       hover:bg-brand-500 transition-colors"
          >
            Retry
          </button>
        </div>
      )}

      {/* ─── Loading State ─────────────────────────────────── */}
      {loading && !error && <SkeletonGrid count={8} />}

      {/* ─── Empty State ───────────────────────────────────── */}
      {!loading && !error && books.length === 0 && (
        <div className="text-center py-20">
          <div className="w-24 h-24 mx-auto mb-6 rounded-full bg-brand-500/10
                         flex items-center justify-center">
            <HiOutlineBookOpen className="w-12 h-12 text-brand-400" />
          </div>
          <h2 className="text-2xl font-bold text-gray-200 mb-3">No Books Found</h2>
          <p className="text-gray-500 max-w-md mx-auto mb-6">
            {search || selectedCategory || selectedRating
              ? 'No books match your current filters. Try adjusting your search.'
              : 'Your library is empty. Click "Scrape Books" to populate it with data from books.toscrape.com.'
            }
          </p>
          {!search && !selectedCategory && !selectedRating && (
            <button
              onClick={handleScrape}
              disabled={scraping}
              className="px-8 py-3 bg-gradient-to-r from-brand-600 to-accent-cyan
                         text-white rounded-xl font-semibold hover:scale-105 transition-transform"
            >
              <HiOutlineSparkles className="w-5 h-5 inline mr-2" />
              Start Scraping
            </button>
          )}
        </div>
      )}

      {/* ─── Book Grid ─────────────────────────────────────── */}
      {!loading && !error && books.length > 0 && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {books.map((book, index) => (
              <BookCard key={book.id} book={book} index={index} />
            ))}
          </div>

          {/* ─── Pagination ──────────────────────────────────── */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-4 mt-10">
              <button
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
                className="flex items-center gap-1 px-4 py-2 rounded-xl text-sm font-medium
                           bg-surface-card border border-surface-border
                           disabled:opacity-30 disabled:cursor-not-allowed
                           hover:bg-surface-hover transition-colors"
              >
                <HiOutlineChevronLeft className="w-4 h-4" /> Prev
              </button>

              <div className="flex items-center gap-2">
                {/* Show page numbers */}
                {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                  let pageNum
                  if (totalPages <= 5) {
                    pageNum = i + 1
                  } else if (page <= 3) {
                    pageNum = i + 1
                  } else if (page >= totalPages - 2) {
                    pageNum = totalPages - 4 + i
                  } else {
                    pageNum = page - 2 + i
                  }
                  return (
                    <button
                      key={pageNum}
                      onClick={() => setPage(pageNum)}
                      className={`w-10 h-10 rounded-xl text-sm font-medium transition-all
                                 ${page === pageNum
                                   ? 'bg-brand-600 text-white shadow-lg shadow-brand-500/30'
                                   : 'bg-surface-card text-gray-400 hover:bg-surface-hover border border-surface-border'
                                 }`}
                    >
                      {pageNum}
                    </button>
                  )
                })}
              </div>

              <button
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="flex items-center gap-1 px-4 py-2 rounded-xl text-sm font-medium
                           bg-surface-card border border-surface-border
                           disabled:opacity-30 disabled:cursor-not-allowed
                           hover:bg-surface-hover transition-colors"
              >
                Next <HiOutlineChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </>
      )}
    </motion.div>
  )
}
