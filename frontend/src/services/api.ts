import axios, { AxiosRequestConfig } from 'axios';

// ✅ Your backend runs on port 5004 (MongoDB Compass local)
const API_URL = 'http://localhost:5004';

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// ✅ Add token to requests if available
api.interceptors.request.use(
  (config: AxiosRequestConfig) => {
    const token = localStorage.getItem('token');
    if (token && config.headers) {
      // ✅ FIXED: wrap Bearer token inside backticks (`) not quotes
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// ✅ AUTH ENDPOINTS (matches your server.js)
export const authAPI = {
  signup: (data: { name: string; email: string; password: string }) =>
    api.post('/create', data),
  login: (data: { email: string; password: string }) =>
    api.post('/login', data),
  getProfile: () => api.get('/profile'),
};

// ✅ PALETTE ENDPOINTS (you can connect these later)
export const paletteAPI = {
  create: (data: { name: string; colors: string[]; isPublic?: boolean; tags?: string[] }) =>
    api.post('/palettes', data),
  getUserPalettes: () => api.get('/palettes/user'),
  getPublicPalettes: () => api.get('/palettes/public'),
  update: (id: string, data: any) => api.put('/palettes/${id}, data'),
  delete: (id: string) => api.delete('/palettes/${id}'),
};

export default api;