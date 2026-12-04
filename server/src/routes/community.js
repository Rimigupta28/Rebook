import { Router } from 'express';
import { z } from 'zod';
import { pool, query } from '../db/pool.js';
import { requireAuth } from '../middleware/auth.js';
import { httpError } from '../middleware/errors.js';

const router = Router();

router.get('/reviews/user/:userId', async (req, res) => {
  const reviews = await query(
    `SELECT r.id, r.rating, r.comment, r.created_at, u.name AS reviewer_name
     FROM reviews r JOIN users u ON u.id = r.reviewer_id
     WHERE r.reviewee_id = ? ORDER BY r.created_at DESC LIMIT 30`,
    [req.params.userId]
  );
  res.json({ reviews });
});

router.post('/reviews', requireAuth, async (req, res) => {
  const data = z.object({
    exchangeId: z.coerce.number().int().positive(),
    rating: z.number().int().min(1).max(5),
    comment: z.string().trim().max(1000).default('')
  }).parse(req.body);
  const exchanges = await query(
    `SELECT id, requester_id, owner_id FROM exchange_requests
     WHERE id = ? AND status = 'completed' AND (requester_id = ? OR owner_id = ?)`,
    [data.exchangeId, req.user.id, req.user.id]
  );
  if (!exchanges[0]) throw httpError(403, 'A review can only be left for a completed exchange you participated in.');
  const revieweeId = Number(exchanges[0].requester_id) === Number(req.user.id)
    ? exchanges[0].owner_id : exchanges[0].requester_id;
  const [result] = await pool.execute(
    'INSERT INTO reviews (exchange_id, reviewer_id, reviewee_id, rating, comment) VALUES (?, ?, ?, ?, ?)',
    [data.exchangeId, req.user.id, revieweeId, data.rating, data.comment]
  );
  res.status(201).json({ id: result.insertId, message: 'Thank you for sharing your experience.' });
});

router.post('/reports', requireAuth, async (req, res) => {
  const data = z.object({
    targetType: z.enum(['book', 'user']),
    targetId: z.coerce.number().int().positive(),
    reason: z.string().trim().min(10).max(1000)
  }).parse(req.body);
  if (data.targetType === 'user' && Number(data.targetId) === Number(req.user.id)) {
    throw httpError(400, 'You cannot report your own account.');
  }
  const table = data.targetType === 'book' ? 'books' : 'users';
  const targets = await query(`SELECT id FROM ${table} WHERE id = ?`, [data.targetId]);
  if (!targets[0]) throw httpError(404, 'Reported item not found.');
  await pool.execute(
    'INSERT INTO reports (reporter_id, target_type, target_id, reason) VALUES (?, ?, ?, ?)',
    [req.user.id, data.targetType, data.targetId, data.reason]
  );
  res.status(201).json({ message: 'Report sent to the ReBook moderation team.' });
});

export default router;
