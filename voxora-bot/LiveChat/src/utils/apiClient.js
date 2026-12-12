import axios from 'axios';

const protocol = window.location.protocol.startsWith('https') ? 'https' : 'http';
const API_BASE = import.meta.env.VITE_API_BASE_URL
  ? `${protocol}://${import.meta.env.VITE_API_BASE_URL}/api`
  : '/api';

const API = axios.create({
  baseURL: API_BASE,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' }
});

// Inject staff JWT token from localStorage
API.interceptors.request.use((config) => {
  const token = localStorage.getItem('livechat_staff_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Auto-logout on 401 (only for protected endpoints, not the login endpoint itself)
API.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && !error.config?.url?.includes('/login')) {
      localStorage.removeItem('livechat_staff_token');
      localStorage.removeItem('livechat_staff_user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export default API;
