import axios from "axios";

// One axios instance for the whole app. The base URL comes from an
// environment variable so the same code works locally and in production.
export const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
export const TOKEN_KEY = "silentvox_token";

const api = axios.create({ baseURL: API_URL, timeout: 20000 });

// Request interceptor: attach the JWT to every request automatically,
// so components never have to remember to add the header.
api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Response interceptor: if the server says our token is invalid or expired,
// log out everywhere (AuthContext listens for this event).
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && localStorage.getItem(TOKEN_KEY)) {
      localStorage.removeItem(TOKEN_KEY);
      window.dispatchEvent(new Event("auth:logout"));
    }
    return Promise.reject(error);
  }
);

// Turns any axios error into one human-readable sentence.
export const getErrorMessage = (error, fallback = "Something went wrong. Try again.") => {
  if (axios.isCancel(error)) return "Cancelled";
  if (error.response?.data?.message) return error.response.data.message;
  if (error.request && !error.response) return "Can't reach the server. Check your connection and try again.";
  return fallback;
};

// Per-field errors from the API ({ errors: { email: "..." } }), for forms.
export const getFieldErrors = (error) => error.response?.data?.errors || {};

export default api;
