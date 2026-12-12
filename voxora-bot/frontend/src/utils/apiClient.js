import axios from 'axios';

// const API = axios.create({
//   baseURL: 'http://159.65.147.176/api',
//   withCredentials: true,
// });
const apiBase = import.meta.env.VITE_API_BASE_URL || '';
const isProdDomain = apiBase.includes('voxora.com');
const protocol = isProdDomain ? 'https' : (window.location.protocol.startsWith('https') ? 'https' : 'http');
const baseURL = apiBase ? `${protocol}://${apiBase}/api` : '/api';
const API = axios.create({
  baseURL,
  withCredentials: true,
});

API.interceptors.request.use((config) => {
  const token = localStorage.getItem('livepos_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

API.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      const errData = error.response.data;
      if (errData && errData.code === 'SESSION_EXPIRED_DUAL_LOGIN') {
        localStorage.removeItem('livepos_token');
        window.location.href = '/auth?session_expired=dual_login';
      }
    }
    return Promise.reject(error);
  }
);

export default API;
