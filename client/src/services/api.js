import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const serverMessage = error.response?.data?.message;
    const fieldErrors = error.response?.data?.errors;
    const message =
      serverMessage ||
      (error.code === 'ECONNABORTED'
        ? 'Request timed out. Please try again.'
        : 'Unable to connect to the server. Please check that the API is running.');

    const normalizedError = new Error(message);
    normalizedError.status = error.response?.status;
    normalizedError.details = fieldErrors || null;
    return Promise.reject(normalizedError);
  }
);

export default api;
