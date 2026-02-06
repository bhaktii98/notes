export type UserRole = 'user' | 'admin';

export interface User {
  id: string;
  email: string;
  role: UserRole;
  createdAt: string;
}

export interface Note {
  id: string;
  userId: string;
  title: string;
  body: string | null;
  createdAt: string;
  updatedAt: string | null;
}

export interface CreateNoteDto {
  title: string;
  body?: string;
}

export interface UpdateNoteDto {
  title?: string;
  body?: string;
}

import { Request } from 'express';

export interface AuthRequest extends Request {
  userId?: string;
  userRole?: UserRole;
}

export interface ErrorResponse {
  error: string;
}

