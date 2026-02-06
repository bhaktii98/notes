/**
 * Simple script to view database entries
 * Run with: node scripts/view-db.js
 */

const sqlite3 = require('sqlite3');
const path = require('path');

const dbPath = path.join(__dirname, '../notes.db');

const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error opening database:', err.message);
    process.exit(1);
  }
  console.log('✅ Connected to database\n');
});

// View users
console.log('📋 USERS:');
console.log('─'.repeat(50));
db.all('SELECT id, email, role, createdAt FROM users ORDER BY createdAt DESC', [], (err, rows) => {
  if (err) {
    console.error('Error:', err.message);
  } else {
    if (rows.length === 0) {
      console.log('No users found\n');
    } else {
      console.table(rows);
      console.log('');
    }
  }

  // View notes
  console.log('📝 NOTES:');
  console.log('─'.repeat(50));
  db.all('SELECT * FROM notes ORDER BY createdAt DESC', [], (err, rows) => {
    if (err) {
      console.error('Error:', err.message);
    } else {
      if (rows.length === 0) {
        console.log('No notes found\n');
      } else {
        console.table(rows);
        console.log('');
      }
    }

    // View refresh tokens (metadata only)
    console.log('🔁 REFRESH TOKENS:');
    console.log('─'.repeat(50));
    db.all(
      'SELECT id, userId, createdAt, expiresAt, revokedAt, replacedByTokenId FROM refresh_tokens ORDER BY createdAt DESC',
      [],
      (err, rows) => {
        if (err) {
          console.error('Error:', err.message);
        } else {
          if (rows.length === 0) {
            console.log('No refresh tokens found\n');
          } else {
            console.table(rows);
            console.log('');
          }
        }

        // Close database
        db.close((err) => {
          if (err) {
            console.error('Error closing database:', err.message);
          } else {
            console.log('✅ Database connection closed');
          }
        });
      }
    );
  });
});

