import { Router, Response } from 'express';
import { AuthRequest } from '../types';
import { db } from '../database/db';
import { authenticate } from '../middleware/auth';
import { validateCreateNote, validateUpdateNote } from '../middleware/validation';
import crypto from 'crypto';

const router = Router();

// All routes require authentication
router.use(authenticate);

/**
 * @swagger
 * /notes:
 *   post:
 *     summary: Create a new note
 *     description: Creates a note owned by the authenticated user. Ownership is inferred from the JWT; you cannot set userId manually.
 *     tags: [Notes]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - title
 *             properties:
 *               title:
 *                 type: string
 *                 maxLength: 80
 *                 example: Shopping list
 *               body:
 *                 type: string
 *                 maxLength: 500
 *                 example: Milk, eggs
 *     responses:
 *       201:
 *         description: Note created successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Note'
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 */
router.post('/', validateCreateNote, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { title, body } = req.body;
    const userId = req.userId!;
    const id = `note_${crypto.randomBytes(8).toString('hex')}`;
    const createdAt = new Date().toISOString();

    await db.run(
      'INSERT INTO notes (id, userId, title, body, createdAt) VALUES (?, ?, ?, ?, ?)',
      [id, userId, title, body || null, createdAt]
    );

    res.status(201).json({
      id,
      title,
      body: body || null,
      createdAt
    });
  } catch (error) {
    console.error('Create note error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * @swagger
 * /notes:
 *   get:
 *     summary: Get all notes for the authenticated user
 *     description: Returns only notes owned by the authenticated user (based on JWT).
 *     tags: [Notes]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of notes
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/Note'
 *       401:
 *         description: Unauthorized
 */
router.get('/', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.userId!;

    const notes = await db.all(
      'SELECT id, title, body, createdAt, updatedAt FROM notes WHERE userId = ? ORDER BY createdAt DESC',
      [userId]
    );

    res.status(200).json(notes);
  } catch (error) {
    console.error('Get notes error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * @swagger
 * /notes/{id}:
 *   patch:
 *     summary: Update a note
 *     description: Updates fields of a note you own. If the note exists but is owned by another user, returns 403.
 *     tags: [Notes]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               title:
 *                 type: string
 *                 maxLength: 80
 *               body:
 *                 type: string
 *                 maxLength: 500
 *     responses:
 *       200:
 *         description: Note updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Note'
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden - note belongs to another user
 *       404:
 *         description: Note not found
 */
router.patch('/:id', validateUpdateNote, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const userId = req.userId!;
    const { title, body } = req.body;

    // Check if note exists and belongs to user
    const note = await db.get('SELECT * FROM notes WHERE id = ?', [id]);

    if (!note) {
      res.status(404).json({ error: 'Note not found' });
      return;
    }

    if (note.userId !== userId) {
      res.status(403).json({ error: 'Forbidden - note belongs to another user' });
      return;
    }

    // Build update query dynamically
    const updates: string[] = [];
    const values: any[] = [];

    if (title !== undefined) {
      updates.push('title = ?');
      values.push(title);
    }

    if (body !== undefined) {
      updates.push('body = ?');
      values.push(body);
    }

    updates.push('updatedAt = ?');
    values.push(new Date().toISOString());
    values.push(id);

    await db.run(
      `UPDATE notes SET ${updates.join(', ')} WHERE id = ?`,
      values
    );

    // Fetch updated note
    const updatedNote = await db.get(
      'SELECT id, title, body, createdAt, updatedAt FROM notes WHERE id = ?',
      [id]
    );

    res.status(200).json(updatedNote);
  } catch (error) {
    console.error('Update note error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * @swagger
 * /notes/{id}:
 *   delete:
 *     summary: Delete a note
 *     description: Deletes a note you own. If the note exists but is owned by another user, returns 403.
 *     tags: [Notes]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       204:
 *         description: Note deleted successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden - note belongs to another user
 *       404:
 *         description: Note not found
 */
router.delete('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const userId = req.userId!;

    // Check if note exists and belongs to user
    const note = await db.get('SELECT * FROM notes WHERE id = ?', [id]);

    if (!note) {
      res.status(404).json({ error: 'Note not found' });
      return;
    }

    if (note.userId !== userId) {
      res.status(403).json({ error: 'Forbidden - note belongs to another user' });
      return;
    }

    await db.run('DELETE FROM notes WHERE id = ?', [id]);

    res.status(204).send();
  } catch (error) {
    console.error('Delete note error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

