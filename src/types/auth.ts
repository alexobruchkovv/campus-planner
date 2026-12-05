/** Типы на границе клиента и сервера — точно по контракту Campus API. */

export interface User {
  id: string;
  login: string;
  name: string;
}

export interface LoginInput {
  login: string;
  password: string;
}

export interface LoginResponse {
  accessToken: string;
  /** Время жизни токена в секундах (43200 = 12 часов). */
  expiresIn: number;
  user: User;
}

export interface UserResponse {
  user: User;
}
