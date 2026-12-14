import axios from 'axios';
import { create } from 'zustand';
import { apiClient } from '../services/api';

export type UserRole = 'student' | 'faculty' | 'canteen_staff' | 'admin';

export type User = {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  isActive?: boolean;
  profileImage?: { url: string | null; publicId: string | null };
};

type Credentials = { email: string; password: string; role?: UserRole };
type Registration = {
  fullName: string;
  email: string;
  password: string;
} & (
  | { role: 'student'; collegeId: string }
  | { role: 'faculty' }
  | { role: 'admin'; confirmPassword: string }
);

type AuthResponse = {
  token: string;
  user: User;
};

type AuthState = {
  accessToken: string | null;
  user: User | null;
  isInitialized: boolean;
  authError: string | null;
  initialize: () => Promise<void>;
  login: (credentials: Credentials) => Promise<User>;
  register: (registration: Registration) => Promise<User>;
  logout: () => Promise<void>;
  clearSession: () => void;
};

let initialization: Promise<void> | null = null;

function normalizeUser(user: User & { _id?: string }): User {
  return { ...user, id: user.id || user._id || '' };
}

function saveAuth(response: AuthResponse) {
  window.sessionStorage.setItem('bellbite_access_token', response.token);
  return { accessToken: response.token, user: normalizeUser(response.user) };
}

export const useAuthStore = create<AuthState>((set) => ({
  accessToken: null,
  user: null,
  isInitialized: false,
  authError: null,

  initialize: () => {
    if (!initialization) {
      initialization = (async () => {
        const token = window.sessionStorage.getItem('bellbite_access_token');
        if (!token) {
          set({ isInitialized: true });
          return;
        }

        set({ accessToken: token });
        try {
          const { data } = await apiClient.get<{ user: User & { _id?: string } }>('/auth/profile');
          set({ user: normalizeUser(data.user), isInitialized: true, authError: null });
        } catch (error) {
          const unauthenticated = axios.isAxiosError(error) && error.response?.status === 401;
          if (unauthenticated) window.sessionStorage.removeItem('bellbite_access_token');
          set({
            accessToken: unauthenticated ? null : token,
            user: null,
            isInitialized: true,
            authError: unauthenticated ? null : 'Authentication service is unavailable. Try again later.'
          });
        }
      })().finally(() => {
        initialization = null;
      });
    }
    return initialization;
  },

  login: async (credentials) => {
    const { data } = await apiClient.post<AuthResponse>('/auth/login', credentials);
    const auth = saveAuth(data);
    set({ ...auth, authError: null, isInitialized: true });
    return auth.user;
  },

  register: async (registration) => {
    const endpoint = registration.role === 'admin' ? '/auth/register-admin' : '/auth/register';
    const { data } = await apiClient.post<AuthResponse>(endpoint, registration);
    const auth = saveAuth(data);
    set({ ...auth, authError: null, isInitialized: true });
    return auth.user;
  },

  logout: async () => {
    window.sessionStorage.removeItem('bellbite_access_token');
    set({ accessToken: null, user: null, isInitialized: true, authError: null });
  },

  clearSession: () => {
    window.sessionStorage.removeItem('bellbite_access_token');
    set({ accessToken: null, user: null, isInitialized: true, authError: null });
  }
}));

if (typeof window !== 'undefined') {
  window.addEventListener('bellbite:session-expired', () => {
    useAuthStore.getState().clearSession();
  });
}
