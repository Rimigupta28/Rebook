import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { query } from '../db/pool.js';
import { httpError } from '../middleware/errors.js';

const router = Router();
const profileSchema = z.object({
  name: z.string().trim().min(2).max(100),
  bio: z.string().trim().max(500).default(''),
  location: z.string().trim().max(120).default(''),
  avatarUrl: z.string().url().max(1000).or(z.literal('')).optional()
});

router.get('/me', requireAuth, async (req, res) => {
  const [ledger, reviews] = await Promise.all([
    query('SELECT id, amount, entry_type, reference_type, reference_id, note, created_at FROM wallet_ledger WHERE user_id = ? ORDER BY created_at DESC LIMIT 50', [req.user.id]),
    query(
      `SELECT ROUND(AVG(rating), 1) AS average_rating, COUNT(*) AS review_count
       FROM reviews WHERE reviewee_id = ?`,
      [req.user.id]
    )
  ]);
  res.json({ user: req.user, ledger, reputation: reviews[0] });
});

router.put('/me', requireAuth, async (req, res) => {
  const data = profileSchema.parse(req.body);
  await query(
    'UPDATE users SET name = ?, bio = ?, location = ?, avatar_url = ? WHERE id = ?',
    [data.name, data.bio, data.location, data.avatarUrl || null, req.user.id]
  );
  const [user] = await query(
    'SELECT id, name, email, bio, location, avatar_url, credit_balance, role FROM users WHERE id = ?',
    [req.user.id]
  );
  res.json({ user });
});

router.get('/:id', async (req, res) => {
  const [users, reviews, books] = await Promise.all([
    query("SELECT id, name, bio, location, avatar_url, created_at FROM users WHERE id = ? AND status = 'active'", [req.params.id]),
    query(
      `SELECT r.id, r.rating, r.comment, r.created_at, u.name AS reviewer_name
       FROM reviews r JOIN users u ON u.id = r.reviewer_id
       WHERE r.reviewee_id = ? ORDER BY r.created_at DESC LIMIT 20`,
      [req.params.id]
    ),
    query(
      `SELECT id, title, author, category, condition_grade, credit_price, cover_url, status
       FROM books WHERE owner_id = ? AND status IN ('available', 'reserved') ORDER BY created_at DESC`,
      [req.params.id]
    )
  ]);
  if (!users[0]) throw httpError(404, 'Member profile not found.');
  res.json({ user: users[0], reviews, books });
});

export default router;
