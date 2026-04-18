/**
 * Book Detail Page
 *
 * Displays comprehensive information about a single book:
 * - Full book metadata (title, price, rating, description, etc.)
 * - AI-generated insights (summary, genre, sentiment)
 * - Recommended similar books carousel
 * - Link to source URL
 */

import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  HiOutlineArrowLeft, HiOutlineGlobeAlt, HiOutlineSparkles,
  HiOutlineTag, HiOutlineHeart, HiOutlineBookOpen,
  HiStar, HiOutlineStar, HiOutlineChartBar
} from 'react-icons/hi2'
import BookCard from '../components/BookCard'
import { PageLoader } from '../components/LoadingSpinner'
import { fetchBookDetail, fetchRecommendations } from '../services/api'

export default function BookDetail() {
  const { id } = useParams()
  const [book, setBook] = useState(null)
  const [recommendations, setRecommendations] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    loadBookData()
  }, [id])

  const loadBookData = async () => {
    setLoading(true)
    setError(null)
    try {
      const [bookRes, recRes] = await Promise.all([
        fetchBookDetail(id),
        fetchRecommendations(id).catch(() => ({ data: { recommendations: [] } }))
      ])
      setBook(bookRes.data)
      setRecommendations(recRes.data.recommendations || [])
    } catch (err) {
      setError('Failed to load book details')
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  // Star rating renderer
  const renderStars = (rating) =>
    Array.from({ length: 5 }, (_, i) => (
      i < rating
        ? <HiStar key={i} className="w-5 h-5 text-accent-amber" />
        : <HiOutlineStar key={i} className="w-5 h-5 text-gray-600" />
    ))

  // Sentiment badge renderer
  const getSentimentBadge = (sentiment) => {
    const map = {
      positive: { class: 'badge-positive', icon: '😊', label: 'Positive' },
      negative: { class: 'badge-negative', icon: '😟', label: 'Negative' },
      neutral: { class: 'badge-neutral', icon: '😐', label: 'Neutral' },
      mixed: { class: 'badge-neutral', icon: '🤔', label: 'Mixed' },
    }
    return map[sentiment?.toLowerCase()] || map.neutral
  }

  if (loading) return <PageLoader message="Loading book details..." />

  if (error || !book) {
    return (
      <div className="text-center py-20">
        <p className="text-gray-400 text-lg">{error || 'Book not found'}</p>
        <Link to="/" className="text-brand-400 hover:text-brand-300 mt-4 inline-block">
          ← Back to Library
        </Link>
      </div>
    )
  }

  const sentiment = getSentimentBadge(book.ai_sentiment)

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
    >
      {/* Back Button */}
      <Link
        to="/"
        className="inline-flex items-center gap-2 text-gray-400 hover:text-brand-300
                   mb-6 text-sm font-medium transition-colors"
      >
        <HiOutlineArrowLeft className="w-4 h-4" />
        Back to Library
      </Link>

      {/* ─── Main Content Grid ─────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

        {/* Left Column: Book Cover + Quick Info */}
        <div className="lg:col-span-1">
          <div className="glass-card p-6 sticky top-24">
            {/* Cover Image */}
            <div className="bg-surface-hover rounded-xl p-6 mb-6">
              <img
                src={book.image_url || 'https://via.placeholder.com/300x400/1a1a2e/6366f1?text=📚'}
                alt={book.title}
                className="w-full max-w-[200px] mx-auto object-contain"
                onError={(e) => {
                  e.target.src = 'https://via.placeholder.com/300x400/1a1a2e/6366f1?text=📚'
                }}
              />
            </div>

            {/* Quick Info Cards */}
            <div className="space-y-3">
              <div className="flex items-center justify-between p-3 bg-surface-hover/50 rounded-xl">
                <span className="text-sm text-gray-500">Price</span>
                <span className="text-xl font-bold text-accent-emerald">£{parseFloat(book.price).toFixed(2)}</span>
              </div>
              <div className="flex items-center justify-between p-3 bg-surface-hover/50 rounded-xl">
                <span className="text-sm text-gray-500">Rating</span>
                <div className="flex items-center gap-1">{renderStars(book.rating)}</div>
              </div>
              <div className="flex items-center justify-between p-3 bg-surface-hover/50 rounded-xl">
                <span className="text-sm text-gray-500">Status</span>
                <span className={`text-sm font-medium ${book.availability?.includes('In stock') ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {book.availability || 'Unknown'}
                </span>
              </div>
              {book.upc && (
                <div className="flex items-center justify-between p-3 bg-surface-hover/50 rounded-xl">
                  <span className="text-sm text-gray-500">UPC</span>
                  <span className="text-sm text-gray-300 font-mono">{book.upc}</span>
                </div>
              )}
            </div>

            {/* Source Link */}
            {book.book_url && (
              <a
                href={book.book_url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 mt-6 px-4 py-3
                           bg-brand-600/20 border border-brand-500/30 rounded-xl
                           text-brand-300 text-sm font-medium
                           hover:bg-brand-600/30 transition-colors"
              >
                <HiOutlineGlobeAlt className="w-4 h-4" />
                View Source
              </a>
            )}
          </div>
        </div>

        {/* Right Column: Details + AI Insights */}
        <div className="lg:col-span-2 space-y-6">

          {/* Title & Category */}
          <div className="glass-card p-6">
            <div className="flex flex-wrap items-start gap-3 mb-4">
              <span className="badge badge-category">{book.category}</span>
              {book.ai_genre && book.ai_genre !== book.category && (
                <span className="badge bg-purple-500/20 text-purple-300 border border-purple-500/30">
                  {book.ai_genre}
                </span>
              )}
            </div>
            <h1 className="text-2xl md:text-3xl font-bold text-gray-100 mb-2">
              {book.title}
            </h1>
            <p className="text-gray-500">
              by <span className="text-gray-300">{book.author || 'Unknown'}</span>
              &nbsp;•&nbsp; {book.num_reviews || 0} reviews
            </p>
          </div>

          {/* Description */}
          {book.description && (
            <div className="glass-card p-6">
              <h2 className="flex items-center gap-2 text-lg font-semibold text-gray-200 mb-4">
                <HiOutlineBookOpen className="w-5 h-5 text-brand-400" />
                Description
              </h2>
              <p className="text-gray-400 leading-relaxed">{book.description}</p>
            </div>
          )}

          {/* ─── AI Insights Section ────────────────────────── */}
          <div className="glass-card p-6 border-brand-500/20">
            <h2 className="flex items-center gap-2 text-lg font-semibold text-gray-200 mb-6">
              <HiOutlineSparkles className="w-5 h-5 text-accent-amber" />
              AI-Generated Insights
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Summary */}
              <div className="md:col-span-2 p-4 bg-brand-500/5 border border-brand-500/10 rounded-xl">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-brand-400 text-sm font-semibold">📝 Summary</span>
                </div>
                <p className="text-gray-300 text-sm leading-relaxed">
                  {book.ai_summary || 'AI summary not yet generated. Trigger scraping with insights enabled.'}
                </p>
              </div>

              {/* Genre Classification */}
              <div className="p-4 bg-purple-500/5 border border-purple-500/10 rounded-xl">
                <div className="flex items-center gap-2 mb-2">
                  <HiOutlineTag className="w-4 h-4 text-purple-400" />
                  <span className="text-purple-400 text-sm font-semibold">Genre Classification</span>
                </div>
                <p className="text-gray-300 text-sm">
                  {book.ai_genre || book.category || 'Not classified'}
                </p>
              </div>

              {/* Sentiment Analysis */}
              <div className="p-4 bg-cyan-500/5 border border-cyan-500/10 rounded-xl">
                <div className="flex items-center gap-2 mb-2">
                  <HiOutlineChartBar className="w-4 h-4 text-accent-cyan" />
                  <span className="text-accent-cyan text-sm font-semibold">Sentiment Analysis</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className={`badge ${sentiment.class}`}>
                    {sentiment.icon} {sentiment.label}
                  </span>
                  {book.ai_sentiment_score && (
                    <div className="flex-1">
                      <div className="h-2 bg-surface-hover rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-rose-500 via-amber-500 to-emerald-500 rounded-full transition-all duration-500"
                          style={{ width: `${(book.ai_sentiment_score * 100).toFixed(0)}%` }}
                        />
                      </div>
                      <p className="text-xs text-gray-500 mt-1">
                        Confidence: {(book.ai_sentiment_score * 100).toFixed(0)}%
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* ─── Recommendations ────────────────────────────── */}
          {recommendations.length > 0 && (
            <div className="glass-card p-6">
              <h2 className="flex items-center gap-2 text-lg font-semibold text-gray-200 mb-6">
                <HiOutlineHeart className="w-5 h-5 text-accent-rose" />
                If you like this book, you'll also like...
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {recommendations.slice(0, 6).map((rec, i) => (
                  <BookCard key={rec.id} book={rec} index={i} />
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  )
}
