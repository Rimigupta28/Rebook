import { Router } from 'express';
import { z } from 'zod';
import { pool, query } from '../db/pool.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { httpError } from '../middleware/errors.js';

const router = Router();
router.use(requireAuth, requireAdmin);

router.get('/reports', async (req, res) => {
  const reports = await query(
    `SELECT r.*, u.name AS reporter_name FROM reports r JOIN users u ON u.id = r.reporter_id
     ORDER BY FIELD(r.status, 'open', 'reviewed', 'dismissed'), r.created_at DESC LIMIT 200`
  );
  res.json({ reports });
});

router.patch('/reports/:id', async (req, res) => {
  const data = z.object({
    status: z.enum(['reviewed', 'dismissed']),
    adminNote: z.string().trim().max(1000).default(''),
    action: z.enum(['none', 'remove_book', 'suspend_user']).default('none')
  }).parse(req.body);
  await (async () => {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const [reports] = await connection.execute('SELECT * FROM reports WHERE id = ? FOR UPDATE', [req.params.id]);
      const report = reports[0];
      if (!report) throw httpError(404, 'Report not found.');
      if (data.action === 'remove_book') {
        if (report.target_type !== 'book') throw httpError(400, 'Only book reports can remove a listing.');
        await connection.execute(
          "UPDATE books SET status = 'removed' WHERE id = ? AND status IN ('available', 'reserved')",
          [report.target_id]
        );
      }
      if (data.action === 'suspend_user') {
        if (report.target_type !== 'user') throw httpError(400, 'Only member reports can suspend an account.');
        if (Number(report.target_id) === Number(req.user.id)) throw httpError(400, 'You cannot suspend your own account.');
        await connection.execute("UPDATE users SET status = 'suspended' WHERE id = ?", [report.target_id]);
      }
      await connection.execute(
        'UPDATE reports SET status = ?, admin_note = ?, reviewed_at = CURRENT_TIMESTAMP WHERE id = ?',
        [data.status, data.adminNote, report.id]
      );
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  })();
  res.json({ message: 'Report updated.' });
});

router.post('/books/:id/remove', async (req, res) => {
  const [result] = await pool.execute(
    "UPDATE books SET status = 'removed' WHERE id = ? AND status IN ('available', 'reserved')",
    [req.params.id]
  );
  if (!result.affectedRows) throw httpError(404, 'Active book listing not found.');
  res.json({ message: 'Listing removed from the marketplace.' });
});

router.patch('/users/:id/status', async (req, res) => {
  const data = z.object({ status: z.enum(['active', 'suspended']) }).parse(req.body);
  if (Number(req.params.id) === Number(req.user.id)) throw httpError(400, 'You cannot suspend your own account.');
  const [result] = await pool.execute('UPDATE users SET status = ? WHERE id = ?', [data.status, req.params.id]);
  if (!result.affectedRows) throw httpError(404, 'Member not found.');
  res.json({ message: `Member ${data.status}.` });
});

export default router;
