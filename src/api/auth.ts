import { LoginInput, LoginResponse, User, UserResponse } from '../types/auth';
import { apiRequest, authorizedFetch } from './client';

/** POST /auth/login — вход. При неверных данных бросает ApiError со статусом 401. */
export function signIn(credentials: LoginInput): Promise<LoginResponse> {
  return apiRequest<LoginResponse>('/auth/login', { method: 'POST', json: credentials });
}

/** GET /auth/me — проверка токена и данные текущего пользователя. */
export async function getCurrentUser(token: string): Promise<User> {
  const body = await authorizedFetch<UserResponse>('/auth/me', token);
  return body.user;
}
