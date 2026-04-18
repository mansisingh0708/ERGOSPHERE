/**
 * Navbar Component — BookBrain AI
 *
 * Fixed top navigation bar with:
 * - Animated brand logo
 * - Navigation links (Dashboard, Q&A)
 * - Responsive mobile hamburger menu
 * - Glassmorphism styling
 */

import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { HiOutlineBookOpen, HiOutlineChatBubbleLeftRight, HiOutlineHome, HiBars3, HiXMark } from 'react-icons/hi2'

const navLinks = [
  { path: '/', label: 'Dashboard', icon: HiOutlineHome },
  { path: '/qa', label: 'Ask AI', icon: HiOutlineChatBubbleLeftRight },
]

export default function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const location = useLocation()

  return (
    <nav className="sticky top-0 z-50 bg-surface-dark/80 backdrop-blur-xl border-b border-surface-border/50">
      <div className="container mx-auto max-w-7xl px-4">
        <div className="flex items-center justify-between h-16">

          {/* Brand Logo */}
          <Link to="/" className="flex items-center gap-3 group">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-brand-500 to-accent-cyan
                            flex items-center justify-center shadow-lg shadow-brand-500/25
                            group-hover:shadow-brand-500/50 transition-shadow duration-300">
              <HiOutlineBookOpen className="w-5 h-5 text-white" />
            </div>
            <div>
              <span className="text-lg font-bold gradient-text">BookBrain</span>
              <span className="text-xs text-gray-500 block -mt-1 font-medium">AI Intelligence</span>
            </div>
          </Link>

          {/* Desktop Navigation Links */}
          <div className="hidden md:flex items-center gap-1">
            {navLinks.map(({ path, label, icon: Icon }) => {
              const isActive = location.pathname === path
              return (
                <Link
                  key={path}
                  to={path}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium
                             transition-all duration-200
                             ${isActive
                               ? 'bg-brand-500/20 text-brand-300 shadow-inner'
                               : 'text-gray-400 hover:text-gray-200 hover:bg-surface-hover/50'
                             }`}
                >
                  <Icon className="w-4 h-4" />
                  {label}
                </Link>
              )
            })}
          </div>

          {/* Mobile Menu Toggle */}
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="md:hidden p-2 rounded-lg text-gray-400 hover:text-white
                       hover:bg-surface-hover/50 transition-colors"
            aria-label="Toggle menu"
          >
            {mobileOpen ? <HiXMark className="w-6 h-6" /> : <HiBars3 className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu Dropdown */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="md:hidden border-t border-surface-border/50 bg-surface-dark/95 backdrop-blur-xl"
          >
            <div className="px-4 py-3 space-y-1">
              {navLinks.map(({ path, label, icon: Icon }) => {
                const isActive = location.pathname === path
                return (
                  <Link
                    key={path}
                    to={path}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium
                               transition-all duration-200
                               ${isActive
                                 ? 'bg-brand-500/20 text-brand-300'
                                 : 'text-gray-400 hover:text-gray-200 hover:bg-surface-hover/50'
                               }`}
                  >
                    <Icon className="w-5 h-5" />
                    {label}
                  </Link>
                )
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  )
}
