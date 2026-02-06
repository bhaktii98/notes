import sqlite3 from 'sqlite3';
import path from 'path';

const dbPath = path.join(process.cwd(), 'notes.db');

export class Database {
  private db!: sqlite3.Database; // Definite assignment assertion
  private initialized: Promise<void>;

  constructor() {
    // Initialize promise immediately to avoid race conditions
    this.initialized = new Promise((resolve, reject) => {
      this.db = new sqlite3.Database(dbPath, (err) => {
        if (err) {
          console.error('Error opening database:', err);
          reject(err);
        } else {
          console.log('Connected to SQLite database');
          // Initialize tables and resolve/reject the promise
          this.initializeTables()
            .then(() => resolve())
            .catch((error) => reject(error));
        }
      });
    });
  }

  async ensureInitialized(): Promise<void> {
    await this.initialized;
  }

  private async initializeTables(): Promise<void> {
    try {
      // ---- Lightweight migration support ----
      // If an older version created `users(id, token)`, migrate it to the new schema.
      const userColumns: Array<{ name: string }> = await this.all(`PRAGMA table_info(users)`);
      const hasTokenColumn = userColumns.some((c) => c.name === 'token');
      const hasEmailColumn = userColumns.some((c) => c.name === 'email');

      if (userColumns.length > 0 && hasTokenColumn && !hasEmailColumn) {
        console.log('Migrating legacy users table (token-based) to email/password schema...');

        await this.run(`ALTER TABLE users RENAME TO users_legacy`);
        await this.run(`
          CREATE TABLE IF NOT EXISTS users (
            id TEXT PRIMARY KEY,
            email TEXT UNIQUE NOT NULL,
            passwordHash TEXT NOT NULL,
            role TEXT NOT NULL DEFAULT 'user',
            createdAt TEXT NOT NULL
          )
        `);

        // We can't recover emails/passwords from legacy tokens; keep legacy table for reference.
        console.log('Legacy users moved to users_legacy (no data migrated into new users).');
      }

      // Users (email/password + role)
      await this.run(`
        CREATE TABLE IF NOT EXISTS users (
          id TEXT PRIMARY KEY,
          email TEXT UNIQUE NOT NULL,
          passwordHash TEXT NOT NULL,
          role TEXT NOT NULL DEFAULT 'user',
          createdAt TEXT NOT NULL
        )
      `);

      // Create notes table
      await this.run(`
        CREATE TABLE IF NOT EXISTS notes (
          id TEXT PRIMARY KEY,
          userId TEXT NOT NULL,
          title TEXT NOT NULL,
          body TEXT,
          createdAt TEXT NOT NULL,
          updatedAt TEXT,
          FOREIGN KEY (userId) REFERENCES users(id)
        )
      `);

      // Refresh tokens (hashed) with rotation support
      await this.run(`
        CREATE TABLE IF NOT EXISTS refresh_tokens (
          id TEXT PRIMARY KEY,                  -- token id (jti)
          userId TEXT NOT NULL,
          tokenHash TEXT UNIQUE NOT NULL,       -- sha256(refreshToken)
          createdAt TEXT NOT NULL,
          expiresAt TEXT NOT NULL,
          revokedAt TEXT,
          replacedByTokenId TEXT,
          FOREIGN KEY (userId) REFERENCES users(id)
        )
      `);

      // Indexes for faster queries
      await this.run(`
        CREATE INDEX IF NOT EXISTS idx_notes_userId ON notes(userId)
      `);
      await this.run(`
        CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)
      `);
      await this.run(`
        CREATE INDEX IF NOT EXISTS idx_refresh_tokens_userId ON refresh_tokens(userId)
      `);

      console.log('Database tables initialized successfully');
    } catch (error) {
      console.error('Error creating tables:', error);
      throw error;
    }
  }

  // Promisified database methods
  run(sql: string, params: any[] = []): Promise<sqlite3.RunResult> {
    return new Promise((resolve, reject) => {
      this.db.run(sql, params, function(err) {
        if (err) reject(err);
        else resolve(this);
      });
    });
  }

  get(sql: string, params: any[] = []): Promise<any> {
    return new Promise((resolve, reject) => {
      this.db.get(sql, params, (err, row) => {
        if (err) reject(err);
        else resolve(row);
      });
    });
  }

  all(sql: string, params: any[] = []): Promise<any[]> {
    return new Promise((resolve, reject) => {
      this.db.all(sql, params, (err, rows) => {
        if (err) reject(err);
        else resolve(rows || []);
      });
    });
  }

  close(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.db.close((err) => {
        if (err) reject(err);
        else resolve();
      });
    });
  }
}

export const db = new Database();

