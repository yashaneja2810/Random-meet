import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

// Create axios instance
const api = axios.create({
  baseURL: `${API_URL}/api`,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true,
});

// Request interceptor to add auth token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor for error handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && localStorage.getItem('token')) {
      // Token expired or invalid
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// Auth API
export const authAPI = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  logout: () => api.post('/auth/logout'),
  verify: () => api.get('/auth/verify'),
  requestRecovery: (data) => api.post('/auth/recover', data),
  resetPassword: (data) => api.post('/auth/reset', data),
};

// User API
export const userAPI = {
  getProfile: () => api.get('/users/profile'),
  getUserById: (id) => api.get(`/users/${id}`),
  updateProfile: (data) => api.put('/users/profile', data),
  uploadAvatar: (data) => api.post('/users/upload-avatar', data),
  searchUsers: (query, limit = 20) => api.get('/users/search', { params: { q: query, limit } }),
  getStats: () => api.get('/users/stats'),
};

// Friends API
export const friendsAPI = {
  getFriends: (status = 'accepted') => api.get(`/friends?status=${status}`),
  getPendingRequests: () => api.get('/friends/requests'),
  checkFriendshipStatus: (userId) => api.get(`/friends/status/${userId}`),
  sendRequest: (friendId) => api.post('/friends/request', { friendId }),
  acceptRequest: (requestId) => api.put(`/friends/${requestId}/accept`),
  rejectRequest: (requestId) => api.delete(`/friends/${requestId}/reject`),
  removeFriend: (friendId) => api.delete(`/friends/${friendId}`),
};

// Messages API
export const messagesAPI = {
  getConversations: () => api.get('/messages/conversations'),
  getMessages: (userId, limit = 50, offset = 0) =>
    api.get(`/messages/${userId}?limit=${limit}&offset=${offset}`),
  sendMessage: (data) => api.post('/messages', data),
  getUnreadCount: () => api.get('/messages/unread'),
  markAsRead: (senderId) => api.put('/messages/read', { senderId }),
};

// Discovery API
export const discoveryAPI = {
  getNextUser: () => api.get('/discovery/next'),
  skipUser: (skippedUserId) => api.post('/discovery/skip', { skippedUserId }),
  likeUser: (likedUserId) => api.post('/discovery/like', { likedUserId }),
  blockUser: (blockedUserId) => api.post('/discovery/block', { blockedUserId }),
  getStats: () => api.get('/discovery/stats'),
};

export default api;
