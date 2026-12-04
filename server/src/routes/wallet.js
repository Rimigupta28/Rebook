import { Router } from 'express';
import { query } from '../db/pool.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.get('/', requireAuth, async (req, res) => {
  const entries = await query(
    `SELECT id, amount, entry_type, reference_type, reference_id, note, created_at
     FROM wallet_ledger WHERE user_id = ? ORDER BY created_at DESC LIMIT 100`,
    [req.user.id]
  );
  res.json({ balance: req.user.credit_balance, entries });
});
export default router;
