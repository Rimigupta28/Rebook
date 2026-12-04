import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { config } from '../config.js';
import { query, withTransaction } from '../db/pool.js';
import { requireAuth } from '../middleware/auth.js';
import { httpError } from '../middleware/errors.js';

const router = Router();
const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(190),
  password: z.string().min(8).max(128)
});
const loginSchema = z.object({
  email: z.string().trim().email().max(190),
  password: z.string().min(1).max(128)
});

function issueToken(user) {
  return jwt.sign({ sub: String(user.id) }, config.jwtSecret, { expiresIn: config.jwtExpiresIn });
}

router.post('/register', async (req, res) => {
  const input = registerSchema.parse(req.body);
  const passwordHash = await bcrypt.hash(input.password, 12);
  const user = await withTransaction(async (connection) => {
    const [result] = await connection.execute(
      'INSERT INTO users (name, email, password_hash, credit_balance) VALUES (?, ?, ?, 20)',
      [input.name, input.email.toLowerCase(), passwordHash]
    );
    await connection.execute(
      `INSERT INTO wallet_ledger (user_id, amount, entry_type, reference_type, reference_id, note)
       VALUES (?, 20, 'welcome', 'user', ?, 'Welcome credits')`,
      [result.insertId, result.insertId]
    );
    const [rows] = await connection.execute(
      'SELECT id, name, email, bio, location, avatar_url, credit_balance, role FROM users WHERE id = ?',
      [result.insertId]
    );
    return rows[0];
  });
  res.status(201).json({ token: issueToken(user), user });
});

router.post('/login', async (req, res) => {
  const input = loginSchema.parse(req.body);
  const rows = await query('SELECT * FROM users WHERE email = ?', [input.email.toLowerCase()]);
  const user = rows[0];
  if (!user || user.status !== 'active' || !(await bcrypt.compare(input.password, user.password_hash))) {
    throw httpError(401, 'Email or password is incorrect.');
  }
  const { password_hash: _passwordHash, status: _status, ...publicUser } = user;
  res.json({ token: issueToken(user), user: publicUser });
});

router.get('/me', requireAuth, (req, res) => res.json({ user: req.user }));

export default router;
