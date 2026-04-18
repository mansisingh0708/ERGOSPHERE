/**
 * Q&A Interface Page — RAG-powered Chat
 *
 * Chat-style interface for asking questions about books in the database.
 * Features:
 * - Message bubbles (user + AI responses)
 * - Source citations in AI answers (clickable book references)
 * - Sample question chips for quick start
 * - Chat history sidebar
 * - Loading animation during RAG processing
 * - Persistent chat history
 */

import { useState, useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  HiOutlinePaperAirplane, HiOutlineSparkles, HiOutlineClock,
  HiOutlineBookOpen, HiOutlineTrash, HiOutlineChatBubbleLeftRight
} from 'react-icons/hi2'
import { askQuestion, fetchChatHistory } from '../services/api'

// Quick-start sample questions for the RAG system
const SAMPLE_QUESTIONS = [
  "What poetry books are available in the collection?",
  "Recommend me a good mystery novel",
  "Which books have the highest ratings?",
  "Tell me about books in the Science Fiction category",
  "What is the most expensive book in the database?",
  "Find me a classic literature recommendation",
]

export default function QAInterface() {
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [history, setHistory] = useState([])
  const [showHistory, setShowHistory] = useState(false)
  const messagesEndRef = useRef(null)
  const inputRef = useRef(null)

  // Auto-scroll to bottom when new messages appear
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  // Load chat history on mount
  useEffect(() => {
    loadHistory()
  }, [])

  const loadHistory = async () => {
    try {
      const res = await fetchChatHistory({ page_size: 50 })
      setHistory(res.data.results || [])
    } catch (err) {
      console.error('Failed to load chat history:', err)
    }
  }

  // ─── Send Question ──────────────────────────────────────
  const handleSubmit = async (questionText = null) => {
    const question = questionText || input.trim()
    if (!question || loading) return

    // Add user message
    const userMsg = { role: 'user', content: question, timestamp: new Date() }
    setMessages(prev => [...prev, userMsg])
    setInput('')
    setLoading(true)

    try {
      const response = await askQuestion(question)
      const data = response.data

      // Add AI response
      const aiMsg = {
        role: 'ai',
        content: data.answer,
        sources: data.sources || [],
        timestamp: new Date(),
        error: data.error || false,
      }
      setMessages(prev => [...prev, aiMsg])
      loadHistory() // Refresh history
    } catch (err) {
      const errorMsg = {
        role: 'ai',
        content: 'Sorry, I encountered an error processing your question. '
                + 'Please make sure the Django backend is running and LM Studio is active.',
        sources: [],
        timestamp: new Date(),
        error: true,
      }
      setMessages(prev => [...prev, errorMsg])
    } finally {
      setLoading(false)
      inputRef.current?.focus()
    }
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSubmit()
    }
  }

  const clearChat = () => {
    setMessages([])
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5 }}
      className="flex gap-6 h-[calc(100vh-7rem)]"
    >
      {/* ─── Chat History Sidebar ──────────────────────────── */}
      <AnimatePresence>
        {showHistory && (
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="hidden md:block w-72 glass-card p-4 overflow-y-auto flex-shrink-0"
          >
            <h3 className="flex items-center gap-2 text-sm font-semibold text-gray-300 mb-4">
              <HiOutlineClock className="w-4 h-4" />
              Chat History
            </h3>
            {history.length === 0 ? (
              <p className="text-xs text-gray-600">No previous conversations</p>
            ) : (
              <div className="space-y-2">
                {history.map((chat) => (
                  <button
                    key={chat.id}
                    onClick={() => handleSubmit(chat.question)}
                    className="w-full text-left p-3 rounded-xl bg-surface-hover/30
                               hover:bg-surface-hover transition-colors group"
                  >
                    <p className="text-xs text-gray-400 line-clamp-2 group-hover:text-gray-300">
                      {chat.question}
                    </p>
                    <p className="text-[10px] text-gray-600 mt-1">
                      {new Date(chat.created_at).toLocaleDateString()}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* ─── Main Chat Area ────────────────────────────────── */}
      <div className="flex-1 flex flex-col glass-card overflow-hidden">

        {/* Chat Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-surface-border/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-brand-500 to-accent-cyan
                           flex items-center justify-center shadow-lg shadow-brand-500/20">
              <HiOutlineSparkles className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-100">BookBrain AI</h2>
              <p className="text-xs text-gray-500">Ask anything about books in the database</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowHistory(!showHistory)}
              className={`p-2 rounded-lg transition-colors ${showHistory ? 'bg-brand-500/20 text-brand-300' : 'text-gray-500 hover:text-gray-300 hover:bg-surface-hover/50'}`}
              title="Toggle chat history"
            >
              <HiOutlineClock className="w-5 h-5" />
            </button>
            <button
              onClick={clearChat}
              className="p-2 rounded-lg text-gray-500 hover:text-rose-400
                         hover:bg-rose-500/10 transition-colors"
              title="Clear chat"
            >
              <HiOutlineTrash className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Messages Area */}
        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">

          {/* Welcome Message (shown when no messages) */}
          {messages.length === 0 && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-center py-12"
            >
              <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-brand-500/10
                             flex items-center justify-center">
                <HiOutlineChatBubbleLeftRight className="w-10 h-10 text-brand-400" />
              </div>
              <h3 className="text-xl font-bold text-gray-200 mb-2">
                Ask me anything about books!
              </h3>
              <p className="text-gray-500 text-sm max-w-md mx-auto mb-8">
                I can search through the book database, provide summaries,
                recommend similar titles, and answer questions about any book.
              </p>

              {/* Sample Question Chips */}
              <div className="flex flex-wrap justify-center gap-2 max-w-2xl mx-auto">
                {SAMPLE_QUESTIONS.map((q, i) => (
                  <button
                    key={i}
                    onClick={() => handleSubmit(q)}
                    className="px-4 py-2 rounded-xl text-xs font-medium
                               bg-surface-hover/50 border border-surface-border/50
                               text-gray-400 hover:text-brand-300 hover:border-brand-500/30
                               hover:bg-brand-500/5 transition-all duration-200"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </motion.div>
          )}

          {/* Chat Messages */}
          {messages.map((msg, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div className={`max-w-[80%] ${
                msg.role === 'user' ? 'chat-bubble-user' : 'chat-bubble-ai'
              } px-5 py-4`}>

                {/* Message Content */}
                <div className={`text-sm leading-relaxed whitespace-pre-wrap ${
                  msg.error ? 'text-rose-300' : 'text-gray-200'
                }`}>
                  {msg.content}
                </div>

                {/* Source Citations (AI messages only) */}
                {msg.sources && msg.sources.length > 0 && (
                  <div className="mt-4 pt-3 border-t border-surface-border/30">
                    <p className="text-[10px] font-semibold text-gray-500 uppercase tracking-wider mb-2">
                      📚 Sources
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {msg.sources.map((source, j) => (
                        <Link
                          key={j}
                          to={source.book_id ? `/book/${source.book_id}` : '#'}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg
                                     bg-brand-500/10 border border-brand-500/20
                                     text-[11px] text-brand-300 font-medium
                                     hover:bg-brand-500/20 transition-colors"
                        >
                          <HiOutlineBookOpen className="w-3 h-3" />
                          {source.title}
                          {source.relevance && (
                            <span className="text-gray-500 ml-1">
                              {(source.relevance * 100).toFixed(0)}%
                            </span>
                          )}
                        </Link>
                      ))}
                    </div>
                  </div>
                )}

                {/* Timestamp */}
                <p className="text-[10px] text-gray-600 mt-2">
                  {msg.timestamp?.toLocaleTimeString()}
                </p>
              </div>
            </motion.div>
          ))}

          {/* Loading Indicator */}
          {loading && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex justify-start"
            >
              <div className="chat-bubble-ai px-5 py-4">
                <div className="flex items-center gap-3">
                  <div className="flex gap-1">
                    <div className="w-2 h-2 rounded-full bg-brand-400 animate-bounce" style={{ animationDelay: '0ms' }} />
                    <div className="w-2 h-2 rounded-full bg-brand-400 animate-bounce" style={{ animationDelay: '150ms' }} />
                    <div className="w-2 h-2 rounded-full bg-brand-400 animate-bounce" style={{ animationDelay: '300ms' }} />
                  </div>
                  <span className="text-xs text-gray-500">Searching books & generating answer...</span>
                </div>
              </div>
            </motion.div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* ─── Input Area ──────────────────────────────────── */}
        <div className="px-6 py-4 border-t border-surface-border/50 bg-surface-dark/50">
          <div className="flex items-end gap-3">
            <div className="flex-1 relative">
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask a question about the books..."
                rows={1}
                id="qa-input"
                className="w-full px-4 py-3 bg-surface-hover/50 border border-surface-border/50
                           rounded-xl text-sm text-gray-200 placeholder-gray-500
                           focus:outline-none focus:border-brand-500/50 focus:ring-1 focus:ring-brand-500/25
                           transition-all duration-200 resize-none"
                style={{ minHeight: '44px', maxHeight: '120px' }}
                onInput={(e) => {
                  e.target.style.height = 'auto'
                  e.target.style.height = Math.min(e.target.scrollHeight, 120) + 'px'
                }}
              />
            </div>
            <button
              onClick={() => handleSubmit()}
              disabled={!input.trim() || loading}
              id="qa-send-btn"
              className="flex items-center justify-center w-11 h-11 rounded-xl
                         bg-gradient-to-r from-brand-600 to-brand-500 text-white
                         disabled:opacity-30 disabled:cursor-not-allowed
                         hover:shadow-lg hover:shadow-brand-500/30
                         transition-all duration-200"
            >
              <HiOutlinePaperAirplane className="w-5 h-5" />
            </button>
          </div>
          <p className="text-[10px] text-gray-600 mt-2 text-center">
            Powered by RAG pipeline • Sentence-Transformers + ChromaDB + Groq Cloud LLM
          </p>
        </div>
      </div>
    </motion.div>
  )
}
