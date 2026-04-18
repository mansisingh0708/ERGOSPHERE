/**
 * BookBrain — App entry point
 * Sets up routing between Dashboard, Book Detail, and the Q&A chat page.
 */

import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import Navbar from './components/Navbar'
import Dashboard from './pages/Dashboard'
import BookDetail from './pages/BookDetail'
import QAInterface from './pages/QAInterface'

function App() {
  return (
    <Router>
      <div className="min-h-screen animated-gradient-bg">
        <Navbar />
        <main className="container mx-auto px-4 py-6 max-w-7xl">
          <AnimatePresence mode="wait">
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/book/:id" element={<BookDetail />} />
              <Route path="/qa" element={<QAInterface />} />
            </Routes>
          </AnimatePresence>
        </main>
      </div>
    </Router>
  )
}

export default App
