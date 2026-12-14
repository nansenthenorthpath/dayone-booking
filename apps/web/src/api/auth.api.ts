import { http } from './http';
import type { AuthResponse, LoginBody, RegisterBody } from './types';

export const authApi = {
  login: async (body: LoginBody) => (await http.post<AuthResponse>('/auth/login', body)).data,
  register: async (body: RegisterBody) => (await http.post<AuthResponse>('/auth/register', body)).data,
  logout: async () => {
    await http.post('/auth/logout');
  },
};
