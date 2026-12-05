import { create } from 'zustand';
import { authAPI } from '../utils/api';
import { initializeSocket, disconnectSocket } from '../utils/socket';

export const useAuthStore = create((set, get) => ({
  user: JSON.parse(localStorage.getItem('user')) || null,
  token: localStorage.getItem('token') || null,
  isAuthenticated: !!localStorage.getItem('token'),
  isInitializing: !!localStorage.getItem('token'),
  isLoading: false,
  error: null,

  // Register
  register: async (credentials) => {
    set({ isLoading: true, error: null });
    try {
      const { data } = await authAPI.register(credentials);
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
      set({ 
        user: data.user, 
        token: data.token, 
        isAuthenticated: true, 
        isInitializing: false,
        isLoading: false 
      });
      
      // Initialize socket connection
      initializeSocket(data.token);
      
      return { success: true };
    } catch (error) {
      const errorMessage = error.response?.data?.error || 'Registration failed';
      set({ error: errorMessage, isLoading: false });
      return { success: false, error: errorMessage };
    }
  },

  // Login
  login: async (credentials) => {
    set({ isLoading: true, error: null });
    try {
      const { data } = await authAPI.login(credentials);
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
      set({ 
        user: data.user, 
        token: data.token, 
        isAuthenticated: true, 
        isInitializing: false,
        isLoading: false 
      });
      
      // Initialize socket connection
      initializeSocket(data.token);
      
      return { success: true };
    } catch (error) {
      const errorMessage = error.response?.data?.error || 'Login failed';
      set({ error: errorMessage, isLoading: false });
      return { success: false, error: errorMessage };
    }
  },

  // Logout
  logout: async () => {
    try {
      await authAPI.logout();
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      disconnectSocket();
      set({ 
        user: null, 
        token: null, 
        isAuthenticated: false, 
        isInitializing: false,
        isLoading: false 
      });
    }
  },

  // Verify token
  verifyToken: async () => {
    const token = localStorage.getItem('token');
    if (!token) {
      set({ isAuthenticated: false, isInitializing: false });
      return false;
    }

    set({ isInitializing: true });
    try {
      const { data } = await authAPI.verify();
      set({ user: data.user, isAuthenticated: true, isInitializing: false });
      
      // Initialize socket if not connected
      initializeSocket(token);
      
      return true;
    } catch (error) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      set({ user: null, token: null, isAuthenticated: false, isInitializing: false });
      return false;
    }
  },

  // Update user profile
  updateUser: (userData) => {
    set({ user: userData });
    localStorage.setItem('user', JSON.stringify(userData));
  },

  // Clear error
  clearError: () => set({ error: null }),
}));
