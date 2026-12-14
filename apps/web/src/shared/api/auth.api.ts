import type {
  AuthResponse,
  ChangePasswordBody,
  LoginBody,
  RegisterBody,
  SessionInfo,
  UpdateProfileBody,
  User,
} from '@task-manager/api-types';
import { http } from './http';

export const authApi = {
  login: async (body: LoginBody) => (await http.post<AuthResponse>('/auth/login', body)).data,
  register: async (body: RegisterBody) => (await http.post<AuthResponse>('/auth/register', body)).data,
  logout: async () => {
    await http.post('/auth/logout');
  },
  logoutAll: async () => {
    await http.post('/auth/logout-all');
  },
  sessions: async () => (await http.get<SessionInfo[]>('/auth/sessions')).data,
  revokeSession: async (id: string) => {
    await http.delete(`/auth/sessions/${id}`);
  },
  changePassword: async (body: ChangePasswordBody) => {
    await http.post('/auth/change-password', body);
  },
  updateProfile: async (body: UpdateProfileBody) => (await http.patch<User>('/users/me', body)).data,
};
