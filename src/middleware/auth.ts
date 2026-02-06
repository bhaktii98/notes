import { Request, Response, NextFunction } from 'express';
import { AuthRequest } from '../types';
import jwt from 'jsonwebtoken';

type JwtPayload = {
  sub: string; // userId
  role: 'user' | 'admin';
  typ?: 'access' | 'refresh';
};

function getAccessTokenSecret(): string {
  return (
    process.env.ACCESS_TOKEN_SECRET ||
    process.env.JWT_SECRET ||
    'dev_secret_change_me'
  );
}

export const authenticate = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Missing or invalid authorization header' });
      return;
    }

    const token = authHeader.substring(7); // Remove 'Bearer ' prefix

    const decoded = jwt.verify(token, getAccessTokenSecret()) as JwtPayload;
    if (decoded.typ && decoded.typ !== 'access') {
      res.status(401).json({ error: 'Invalid token' });
      return;
    }
    req.userId = decoded.sub;
    req.userRole = decoded.role;
    next();
  } catch (error) {
    res.status(401).json({ error: 'Invalid token' });
  }
};

