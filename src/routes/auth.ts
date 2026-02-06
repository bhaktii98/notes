import { Router, Request, Response } from 'express';
import { db } from '../database/db';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt, { Secret, SignOptions } from 'jsonwebtoken';

const router = Router();

function sha256(input: string): string {
  return crypto.createHash('sha256').update(input).digest('hex');
}

function getAccessTokenSecret(): Secret {
  return process.env.ACCESS_TOKEN_SECRET || process.env.JWT_SECRET || 'dev_secret_change_me';
}

function getRefreshTokenSecret(): Secret {
  return process.env.REFRESH_TOKEN_SECRET || 'dev_refresh_secret_change_me';
}

function getAccessTokenExpiresIn(): SignOptions['expiresIn'] {
  return (process.env.ACCESS_TOKEN_EXPIRES_IN || process.env.JWT_EXPIRES_IN || '1h') as SignOptions['expiresIn'];
}

function getRefreshTokenExpiresIn(): SignOptions['expiresIn'] {
  return (process.env.REFRESH_TOKEN_EXPIRES_IN || '7d') as SignOptions['expiresIn'];
}

function signAccessToken(payload: { sub: string; role: string }): string {
  return jwt.sign({ ...payload, typ: 'access' }, getAccessTokenSecret(), { expiresIn: getAccessTokenExpiresIn() });
}

function signRefreshToken(payload: { sub: string; jti: string }): string {
  return jwt.sign({ ...payload, typ: 'refresh' }, getRefreshTokenSecret(), { expiresIn: getRefreshTokenExpiresIn() });
}

function expiresAtFromNow(ttlSeconds: number): string {
  return new Date(Date.now() + ttlSeconds * 1000).toISOString();
}

/**
 * @swagger
 * /auth/register:
 *   post:
 *     summary: Register a new user (email + password)
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - password
 *             properties:
 *               email:
 *                 type: string
 *                 example: alice@example.com
 *               password:
 *                 type: string
 *                 example: Passw0rd!
 *     responses:
 *       201:
 *         description: User created
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/User'
 *       400:
 *         description: Invalid request / validation error
 *       409:
 *         description: Email already exists
 */
router.post('/register', async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password } = req.body;

    if (!email || typeof email !== 'string') {
      res.status(400).json({ error: 'email is required' });
      return;
    }
    if (!password || typeof password !== 'string') {
      res.status(400).json({ error: 'password is required' });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (normalizedEmail.length < 5 || normalizedEmail.length > 254 || !normalizedEmail.includes('@')) {
      res.status(400).json({ error: 'email is invalid' });
      return;
    }
    if (password.length < 8 || password.length > 72) {
      res.status(400).json({ error: 'password must be 8-72 characters' });
      return;
    }

    const existing = await db.get('SELECT id FROM users WHERE email = ?', [normalizedEmail]);
    if (existing) {
      res.status(409).json({ error: 'email already exists' });
      return;
    }

    const id = `user_${crypto.randomBytes(8).toString('hex')}`;
    const createdAt = new Date().toISOString();
    const passwordHash = await bcrypt.hash(password, 10);

    await db.run(
      'INSERT INTO users (id, email, passwordHash, role, createdAt) VALUES (?, ?, ?, ?, ?)',
      [id, normalizedEmail, passwordHash, 'user', createdAt]
    );

    res.status(201).json({ id, email: normalizedEmail, role: 'user', createdAt });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * @swagger
 * /auth/login:
 *   post:
 *     summary: Login with email + password and receive access + refresh tokens
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - password
 *             properties:
 *               email:
 *                 type: string
 *                 example: alice@example.com
 *               password:
 *                 type: string
 *                 example: Passw0rd!
 *     responses:
 *       200:
 *         description: Login success
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 accessToken:
 *                   type: string
 *                 refreshToken:
 *                   type: string
 *                 user:
 *                   $ref: '#/components/schemas/User'
 *       400:
 *         description: Invalid request
 *       401:
 *         description: Invalid credentials
 */
router.post('/login', async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password } = req.body;

    if (!email || typeof email !== 'string' || !password || typeof password !== 'string') {
      res.status(400).json({ error: 'email and password are required' });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await db.get('SELECT id, email, passwordHash, role FROM users WHERE email = ?', [normalizedEmail]);
    if (!user) {
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    }

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) {
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    }

    const accessToken = signAccessToken({ sub: user.id, role: user.role });

    const refreshTokenId = crypto.randomUUID();
    const refreshToken = signRefreshToken({ sub: user.id, jti: refreshTokenId });
    const tokenHash = sha256(refreshToken);
    const createdAt = new Date().toISOString();

    // Calculate refresh expiry timestamp for DB (best-effort). If env is not parseable, default 7 days.
    const refreshTtlSeconds =
      typeof process.env.REFRESH_TOKEN_TTL_SECONDS === 'string'
        ? Number(process.env.REFRESH_TOKEN_TTL_SECONDS)
        : 7 * 24 * 60 * 60;
    const expiresAt = expiresAtFromNow(Number.isFinite(refreshTtlSeconds) ? refreshTtlSeconds : 7 * 24 * 60 * 60);

    await db.run(
      'INSERT INTO refresh_tokens (id, userId, tokenHash, createdAt, expiresAt) VALUES (?, ?, ?, ?, ?)',
      [refreshTokenId, user.id, tokenHash, createdAt, expiresAt]
    );

    res.status(200).json({
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

type RefreshJwtPayload = {
  sub: string;
  jti: string;
  typ?: 'refresh' | 'access';
};

/**
 * @swagger
 * /auth/refresh:
 *   post:
 *     summary: Rotate refresh token and get a new access token
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - refreshToken
 *             properties:
 *               refreshToken:
 *                 type: string
 *     responses:
 *       200:
 *         description: Tokens rotated
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/AuthTokens'
 *       400:
 *         description: Invalid request
 *       401:
 *         description: Invalid refresh token
 */
router.post('/refresh', async (req: Request, res: Response): Promise<void> => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken || typeof refreshToken !== 'string') {
      res.status(400).json({ error: 'refreshToken is required' });
      return;
    }

    let decoded: RefreshJwtPayload;
    try {
      decoded = jwt.verify(refreshToken, getRefreshTokenSecret()) as RefreshJwtPayload;
    } catch {
      res.status(401).json({ error: 'Invalid refresh token' });
      return;
    }

    if (decoded.typ && decoded.typ !== 'refresh') {
      res.status(401).json({ error: 'Invalid refresh token' });
      return;
    }

    const tokenHash = sha256(refreshToken);
    const row = await db.get(
      'SELECT id, userId, expiresAt, revokedAt FROM refresh_tokens WHERE id = ? AND userId = ? AND tokenHash = ?',
      [decoded.jti, decoded.sub, tokenHash]
    );

    if (!row) {
      res.status(401).json({ error: 'Invalid refresh token' });
      return;
    }
    if (row.revokedAt) {
      res.status(401).json({ error: 'Refresh token revoked' });
      return;
    }
    if (new Date(row.expiresAt).getTime() <= Date.now()) {
      res.status(401).json({ error: 'Refresh token expired' });
      return;
    }

    const user = await db.get('SELECT id, role FROM users WHERE id = ?', [row.userId]);
    if (!user) {
      res.status(401).json({ error: 'Invalid refresh token' });
      return;
    }

    // Rotate refresh token
    const newRefreshTokenId = crypto.randomUUID();
    const newRefreshToken = signRefreshToken({ sub: user.id, jti: newRefreshTokenId });
    const newTokenHash = sha256(newRefreshToken);
    const now = new Date().toISOString();

    const refreshTtlSeconds =
      typeof process.env.REFRESH_TOKEN_TTL_SECONDS === 'string'
        ? Number(process.env.REFRESH_TOKEN_TTL_SECONDS)
        : 7 * 24 * 60 * 60;
    const expiresAt = expiresAtFromNow(Number.isFinite(refreshTtlSeconds) ? refreshTtlSeconds : 7 * 24 * 60 * 60);

    await db.run(
      'INSERT INTO refresh_tokens (id, userId, tokenHash, createdAt, expiresAt) VALUES (?, ?, ?, ?, ?)',
      [newRefreshTokenId, user.id, newTokenHash, now, expiresAt]
    );
    await db.run(
      'UPDATE refresh_tokens SET revokedAt = ?, replacedByTokenId = ? WHERE id = ?',
      [now, newRefreshTokenId, row.id]
    );

    const accessToken = signAccessToken({ sub: user.id, role: user.role });

    res.status(200).json({ accessToken, refreshToken: newRefreshToken });
  } catch (error) {
    console.error('Refresh error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * @swagger
 * /auth/logout:
 *   post:
 *     summary: Revoke a refresh token (logout)
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - refreshToken
 *             properties:
 *               refreshToken:
 *                 type: string
 *     responses:
 *       204:
 *         description: Logged out
 *       400:
 *         description: Invalid request
 *       500:
 *         description: Internal server error
 */
router.post('/logout', async (req: Request, res: Response): Promise<void> => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken || typeof refreshToken !== 'string') {
      res.status(400).json({ error: 'refreshToken is required' });
      return;
    }

    // Best effort revoke: verify signature to extract jti/sub; if invalid, still return 204 to avoid leaking info.
    try {
      const decoded = jwt.verify(refreshToken, getRefreshTokenSecret()) as RefreshJwtPayload;
      const tokenHash = sha256(refreshToken);
      const now = new Date().toISOString();
      await db.run(
        'UPDATE refresh_tokens SET revokedAt = ? WHERE id = ? AND userId = ? AND tokenHash = ? AND revokedAt IS NULL',
        [now, decoded.jti, decoded.sub, tokenHash]
      );
    } catch {
      // ignore
    }

    res.status(204).send();
  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

