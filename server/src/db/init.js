import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import { config } from '../config.js';
import { pool } from './pool.js';

const here = path.dirname(fileURLToPath(import.meta.url));

async function seed() {
  const demoPassword = await bcrypt.hash('RebookDemo!2026', 12);
  const users = [
    ['reader@rebook.local', 'Alex Reader', 'member'],
    ['maya@rebook.local', 'Maya Chen', 'member'],
    ['admin@rebook.local', 'ReBook Admin', 'admin']
  ];

  for (const [email, name, role] of users) {
    await pool.execute(
      `INSERT INTO users (name, email, password_hash, bio, location, role, credit_balance)
       VALUES (?, ?, ?, ?, ?, ?, 20)
       ON DUPLICATE KEY UPDATE email = VALUES(email)`,
      [name, email, demoPassword, 'A local demo account for exploring ReBook.', 'Portland, OR', role]
    );
    const [[user]] = await pool.execute('SELECT id FROM users WHERE email = ?', [email]);
    await pool.execute(
      `INSERT IGNORE INTO wallet_ledger (user_id, amount, entry_type, reference_type, reference_id, note)
       VALUES (?, 20, 'welcome', 'user', ?, 'Welcome credits')`,
      [user.id, user.id]
    );
  }

  const [[reader]] = await pool.execute('SELECT id FROM users WHERE email = ?', ['reader@rebook.local']);
  const [[maya]] = await pool.execute('SELECT id FROM users WHERE email = ?', ['maya@rebook.local']);
  const books = [
    [reader.id, 'The Midnight Library', 'Matt Haig', 'Fiction', 'Very good', 'A thoughtful novel about second chances and the lives we might have lived.', 8, 'https://covers.openlibrary.org/b/isbn/9780525559474-L.jpg'],
    [reader.id, 'Educated', 'Tara Westover', 'Memoir', 'Good', 'A powerful memoir about family, education, and finding your own path.', 6, 'https://covers.openlibrary.org/b/isbn/9780399590504-L.jpg'],
    [maya.id, 'Project Hail Mary', 'Andy Weir', 'Science Fiction', 'Like new', 'A lone astronaut wakes up far from home with a mission to save humanity.', 10, 'https://covers.openlibrary.org/b/isbn/9780593135204-L.jpg'],
    [maya.id, 'Atomic Habits', 'James Clear', 'Personal Growth', 'Very good', 'A practical guide to building good habits and breaking bad ones.', 7, 'https://covers.openlibrary.org/b/isbn/9780735211292-L.jpg'],
    [maya.id, 'The Song of Achilles', 'Madeline Miller', 'Fiction', 'Good', 'A lyrical retelling of the friendship and love between Achilles and Patroclus.', 6, 'https://covers.openlibrary.org/b/isbn/9780062060624-L.jpg']
  ];
  for (const [ownerId, title, author, category, condition, description, price, cover] of books) {
    await pool.execute(
      `INSERT INTO books (owner_id, title, author, category, condition_grade, description, credit_price, cover_url)
       SELECT ?, ?, ?, ?, ?, ?, ?, ?
       WHERE NOT EXISTS (SELECT 1 FROM books WHERE owner_id = ? AND title = ?)`,
      [ownerId, title, author, category, condition, description, price, cover, ownerId, title]
    );
  }
}

try {
  await pool.query(
    `CREATE TABLE IF NOT EXISTS schema_migrations (
      version VARCHAR(180) NOT NULL PRIMARY KEY,
      applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`
  );
  const [appliedRows] = await pool.query('SELECT version FROM schema_migrations');
  const applied = new Set(appliedRows.map((row) => row.version));
  const migrationsDir = path.join(here, 'migrations');
  const migrationFiles = (await readdir(migrationsDir)).filter((file) => file.endsWith('.sql')).sort();
  for (const file of migrationFiles) {
    if (applied.has(file)) continue;
    const migration = await readFile(path.join(migrationsDir, file), 'utf8');
    for (const statement of migration.split(';').map((part) => part.trim()).filter(Boolean)) {
      await pool.query(statement);
    }
    await pool.execute('INSERT INTO schema_migrations (version) VALUES (?)', [file]);
  }
  if (config.seedDemoData) await seed();
  console.log(config.seedDemoData ? 'ReBook migrations applied; demo data is ready.' : 'ReBook migrations applied.');
} catch (error) {
  console.error('Database initialization failed:', error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
