import axios from 'axios';

const protocol = window.location.protocol.startsWith('https') ? 'https' : 'http';
const dynamicBaseUrl = (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
  ? 'http://localhost:3001'
  : `${protocol}://${import.meta.env.VITE_API_BASE_URL || window.location.hostname}`;

// 🟢 2. Build the Axios client using the dynamic domain
const API = axios.create({
  baseURL: `${dynamicBaseUrl}/api`,
  headers: { 'Content-Type': 'application/json' }
});

API.interceptors.request.use((config) => {
  const token = localStorage.getItem('livepos_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export default API;
