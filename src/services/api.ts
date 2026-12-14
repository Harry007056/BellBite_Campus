import axios from 'axios';

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL
  || (import.meta.env.DEV
    ? 'http://localhost:5000/api'
    : 'https://bellbite-campus.onrender.com/api');
  
export const apiClient = axios.create({
  baseURL: apiBaseUrl
});

apiClient.interceptors.request.use((config) => {
  const token = window.sessionStorage.getItem('bellbite_access_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      const requestUrl = error.config?.url ?? '';
      if (!requestUrl.endsWith('/auth/login') && !requestUrl.endsWith('/auth/register')) {
        window.sessionStorage.removeItem('bellbite_access_token');
        window.dispatchEvent(new Event('bellbite:session-expired'));
      }
    }
    return Promise.reject(error);
  }
);

export function getApiErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as
      | { message?: unknown; errors?: unknown }
      | undefined;
    if (typeof data?.message === 'string') return data.message;
    if (Array.isArray(data?.errors)) {
      return data.errors
        .map((issue) => {
          if (typeof issue === 'object' && issue !== null && 'message' in issue) {
            return String(issue.message);
          }
          return 'Invalid input';
        })
        .join('. ');
    }
    if (data?.errors && typeof data.errors === 'object') {
      return Object.values(data.errors as Record<string, unknown>)
        .flatMap((messages) => Array.isArray(messages) ? messages : [messages])
        .filter((message): message is string => typeof message === 'string')
        .join('. ');
    }
    if (!error.response) return 'Cannot reach BellBite. Check your connection and try again.';
  }
  if (error instanceof Error && error.message) return error.message;
  return 'Something went wrong. Please try again.';
}
