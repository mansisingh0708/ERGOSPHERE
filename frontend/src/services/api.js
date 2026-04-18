import axios from 'axios'

const api = axios.create({
  baseURL: '/api',
  timeout: 600000, // long timeout since scraping can take a while
  headers: { 'Content-Type': 'application/json' },
})

export const fetchBooks = (params = {}) => api.get('/books/', { params })

export const fetchBookDetail = (id) => api.get(`/books/${id}/`)

export const fetchRecommendations = (id) => api.get(`/books/${id}/recommendations/`)

export const fetchCategories = () => api.get('/books/categories/')

export const uploadBooks = (pages = 50, generateInsights = true) =>
  api.post('/books/upload/', { pages, generate_insights: generateInsights })

export const askQuestion = (question) => api.post('/books/ask/', { question })

export const fetchChatHistory = (params = {}) => api.get('/chat-history/', { params })

export default api
