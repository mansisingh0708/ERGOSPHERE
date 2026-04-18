/**
 * BookCard Component
 *
 * Displays a book in the dashboard grid with:
 * - Cover image with hover zoom effect
 * - Title, category badge, star rating
 * - Price and availability
 * - Glassmorphism card with glow-on-hover
 */

import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { HiOutlineStar, HiStar } from 'react-icons/hi2'

export default function BookCard({ book, index }) {
  // Render star rating (filled + empty stars)
  const renderStars = (rating) => {
    return Array.from({ length: 5 }, (_, i) => (
      i < rating
        ? <HiStar key={i} className="w-4 h-4 text-accent-amber" />
        : <HiOutlineStar key={i} className="w-4 h-4 text-gray-600" />
    ))
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: index * 0.05 }}
    >
      <Link
        to={`/book/${book.id}`}
        id={`book-card-${book.id}`}
        className="block glass-card glow-border hover-lift group"
      >
        {/* Book Cover Image */}
        <div className="relative overflow-hidden rounded-t-2xl bg-surface-hover h-52">
          <img
            src={book.image_url || '/placeholder-book.png'}
            alt={book.title}
            className="w-full h-full object-contain p-4 group-hover:scale-110 transition-transform duration-500"
            onError={(e) => {
              e.target.src = 'https://via.placeholder.com/200x280/1a1a2e/6366f1?text=📚'
            }}
          />
          {/* Category badge overlay */}
          <div className="absolute top-3 right-3">
            <span className="badge badge-category text-[10px]">
              {book.category || book.ai_genre || 'Book'}
            </span>
          </div>
        </div>

        {/* Card Content */}
        <div className="p-4 space-y-3">
          {/* Title */}
          <h3 className="font-semibold text-gray-100 text-sm leading-tight line-clamp-2
                         group-hover:text-brand-300 transition-colors duration-200">
            {book.title}
          </h3>

          {/* Author */}
          <p className="text-xs text-gray-500">
            {book.author !== 'Unknown' ? book.author : 'Author not available'}
          </p>

          {/* Star Rating */}
          <div className="flex items-center gap-1">
            {renderStars(book.rating)}
            <span className="text-xs text-gray-500 ml-1">
              ({book.num_reviews || 0} reviews)
            </span>
          </div>

          {/* Price & Availability */}
          <div className="flex items-center justify-between pt-2 border-t border-surface-border/30">
            <span className="text-lg font-bold text-accent-emerald">
              £{parseFloat(book.price).toFixed(2)}
            </span>
            <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full
                            ${book.availability?.includes('In stock')
                              ? 'bg-emerald-500/10 text-emerald-400'
                              : 'bg-rose-500/10 text-rose-400'
                            }`}>
              {book.availability?.includes('In stock') ? '● In Stock' : '○ Out of Stock'}
            </span>
          </div>
        </div>
      </Link>
    </motion.div>
  )
}
