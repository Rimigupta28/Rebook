import { Router } from 'express';
import { pool, query } from '../db/pool.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

router.get('/', async (req, res) => {
  const books = await query(
    `SELECT b.id, b.title, b.author, b.category, b.condition_grade, b.credit_price, b.cover_url, b.status,
      u.name AS owner_name FROM wishlists w JOIN books b ON b.id = w.book_id
      JOIN users u ON u.id = b.owner_id WHERE w.user_id = ? AND b.status <> 'removed'
      ORDER BY w.created_at DESC`,
    [req.user.id]
  );
  res.json({ books });
});

router.post('/:bookId', async (req, res) => {
  const [result] = await pool.execute(
    `INSERT IGNORE INTO wishlists (user_id, book_id)
     SELECT ?, id FROM books WHERE id = ? AND status = 'available'`,
    [req.user.id, req.params.bookId]
  );
  if (result.affectedRows) return res.status(201).json({ message: 'Added to your wishlist.' });
  const [existing] = await query(
    "SELECT w.book_id FROM wishlists w JOIN books b ON b.id = w.book_id WHERE w.user_id = ? AND w.book_id = ? AND b.status = 'available'",
    [req.user.id, req.params.bookId]
  );
  if (existing.length) return res.json({ message: 'This book is already on your wishlist.' });
  res.status(404).json({ error: 'Available book not found.' });
});

router.delete('/:bookId', async (req, res) => {
  await pool.execute('DELETE FROM wishlists WHERE user_id = ? AND book_id = ?', [req.user.id, req.params.bookId]);
  res.json({ message: 'Removed from your wishlist.' });
});

export default router;
