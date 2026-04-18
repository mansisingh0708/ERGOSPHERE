/**
 * LoadingSpinner Component
 *
 * Reusable loading states:
 * - Spinner: Animated rotating circle
 * - SkeletonCard: Shimmer placeholder for book grid
 * - SkeletonDetail: Shimmer placeholder for book detail page
 */

import { motion } from 'framer-motion'

/** Animated spinning loader with gradient ring */
export function Spinner({ size = 'md', text = 'Loading...' }) {
  const sizeMap = { sm: 'w-6 h-6', md: 'w-10 h-10', lg: 'w-16 h-16' }

  return (
    <div className="flex flex-col items-center justify-center gap-4 py-12">
      <div className={`${sizeMap[size]} rounded-full border-2 border-surface-border
                       border-t-brand-500 animate-spin`} />
      {text && <p className="text-sm text-gray-500 animate-pulse">{text}</p>}
    </div>
  )
}

/** Skeleton loading card for book grid */
export function SkeletonCard() {
  return (
    <div className="glass-card overflow-hidden">
      <div className="h-52 skeleton" />
      <div className="p-4 space-y-3">
        <div className="h-4 skeleton w-3/4" />
        <div className="h-3 skeleton w-1/2" />
        <div className="h-3 skeleton w-2/3" />
        <div className="flex justify-between pt-2">
          <div className="h-6 skeleton w-16" />
          <div className="h-4 skeleton w-20" />
        </div>
      </div>
    </div>
  )
}

/** Grid of skeleton cards for dashboard loading state */
export function SkeletonGrid({ count = 8 }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
      {Array.from({ length: count }, (_, i) => (
        <SkeletonCard key={i} />
      ))}
    </div>
  )
}

/** Full-page loading overlay with animated brain icon */
export function PageLoader({ message = 'Loading...' }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="flex flex-col items-center justify-center min-h-[50vh] gap-6"
    >
      <div className="relative">
        <div className="w-20 h-20 rounded-full bg-brand-500/10 flex items-center justify-center">
          <span className="text-4xl animate-bounce">🧠</span>
        </div>
        <div className="absolute inset-0 w-20 h-20 rounded-full border-2
                       border-brand-500/30 border-t-brand-500 animate-spin" />
      </div>
      <p className="text-gray-400 text-sm font-medium">{message}</p>
    </motion.div>
  )
}
