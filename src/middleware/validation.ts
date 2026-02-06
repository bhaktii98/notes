import { Request, Response, NextFunction } from 'express';
import { CreateNoteDto, UpdateNoteDto, ErrorResponse } from '../types';

export const validateCreateNote = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const { title, body }: CreateNoteDto = req.body;

  // Check if title exists
  if (!title || typeof title !== 'string') {
    res.status(400).json({ error: 'Title is required' });
    return;
  }

  // Trim and validate title
  const trimmedTitle = title.trim();
  if (trimmedTitle.length === 0) {
    res.status(400).json({ error: 'Title cannot be empty' });
    return;
  }

  if (trimmedTitle.length > 80) {
    res.status(400).json({ error: 'Title must be 80 characters or less' });
    return;
  }

  // Validate body if provided
  if (body !== undefined && body !== null) {
    if (typeof body !== 'string') {
      res.status(400).json({ error: 'Body must be a string' });
      return;
    }
    if (body.length > 500) {
      res.status(400).json({ error: 'Body must be 500 characters or less' });
      return;
    }
  }

  // Store validated data
  req.body = {
    title: trimmedTitle,
    body: body ? body.trim() : null
  };

  next();
};

export const validateUpdateNote = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const { title, body }: UpdateNoteDto = req.body;

  // Check if at least one field is provided
  if (title === undefined && body === undefined) {
    res.status(400).json({ error: 'At least one field (title or body) must be provided' });
    return;
  }

  const validatedData: UpdateNoteDto = {};

  // Validate title if provided
  if (title !== undefined) {
    if (typeof title !== 'string') {
      res.status(400).json({ error: 'Title must be a string' });
      return;
    }

    const trimmedTitle = title.trim();
    if (trimmedTitle.length === 0) {
      res.status(400).json({ error: 'Title cannot be empty' });
      return;
    }

    if (trimmedTitle.length > 80) {
      res.status(400).json({ error: 'Title must be 80 characters or less' });
      return;
    }

    validatedData.title = trimmedTitle;
  }

  // Validate body if provided
  if (body !== undefined && body !== null) {
    if (typeof body !== 'string') {
      res.status(400).json({ error: 'Body must be a string' });
      return;
    }
    if (body.length > 500) {
      res.status(400).json({ error: 'Body must be 500 characters or less' });
      return;
    }
    validatedData.body = body.trim();
  }

  req.body = validatedData;
  next();
};

