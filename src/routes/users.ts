import { Router, Response } from 'express';
import { db } from '../database/db';
import { authenticate } from '../middleware/auth';
import { requireAdmin } from '../middleware/authorize';
import { AuthRequest } from '../types';

const router = Router();

router.use(authenticate);
router.use(requireAdmin);

/**
 * @swagger
 * /users:
 *   get:
 *     summary: List all users (admin only)
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of users
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 type: object
 *                 properties:
 *                   id:
 *                     type: string
 *                   email:
 *                     type: string
 *                   role:
 *                     type: string
 *                   createdAt:
 *                     type: string
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden
 */
router.get('/', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const users = await db.all('SELECT id, email, role, createdAt FROM users ORDER BY createdAt DESC');
    res.status(200).json(users);
  } catch (error) {
    console.error('List users error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;


