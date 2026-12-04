import { Router } from 'express';
import { z } from 'zod';
import { pool, query } from '../db/pool.js';
import { requireAuth } from '../middleware/auth.js';
import { httpError } from '../middleware/errors.js';

const router = Router();
const bookSchema = z.object({
  title: z.string().trim().min(1).max(180),
  author: z.string().trim().min(1).max(140),
  isbn: z.string().trim().max(20).optional().default(''),
  category: z.string().trim().min(1).max(80),
  condition: z.enum(['Like new', 'Very good', 'Good', 'Fair']),
  description: z.string().trim().min(10).max(10000),
  coverUrl: z.string().url().max(1000).or(z.literal('')).optional(),
  creditPrice: z.number().int().min(1).max(100)
});

const bookSelect = `SELECT b.id, b.owner_id, b.title, b.author, b.isbn, b.category, b.condition_grade,
  b.description, b.cover_url, b.credit_price, b.status, b.created_at,
  u.name AS owner_name, u.location AS owner_location, u.avatar_url AS owner_avatar
  FROM books b JOIN users u ON u.id = b.owner_id`;

router.get('/', async (req, res) => {
  const { search = '', category = '', condition = '', owner = '', status = 'available', sort = 'newest' } = req.query;
  const params = [];
  const where = ["b.status = ?", "u.status = 'active'"];
  params.push(status === 'all' ? 'available' : status);
  if (search.trim()) {
    where.push('(b.title LIKE ? OR b.author LIKE ? OR b.description LIKE ?)');
    const term = `%${search.trim()}%`;
    params.push(term, term, term);
  }
  if (category) { where.push('b.category = ?'); params.push(category); }
  if (condition) { where.push('b.condition_grade = ?'); params.push(condition); }
  if (owner) { where.push('b.owner_id = ?'); params.push(owner); }
  const order = sort === 'price-low' ? 'b.credit_price ASC, b.created_at DESC'
    : sort === 'price-high' ? 'b.credit_price DESC, b.created_at DESC'
      : 'b.created_at DESC';
  const [books, categories] = await Promise.all([
    query(`${bookSelect} WHERE ${where.join(' AND ')} ORDER BY ${order} LIMIT 100`, params),
    query("SELECT DISTINCT category FROM books WHERE status = 'available' ORDER BY category")
  ]);
  res.json({ books, categories: categories.map((item) => item.category) });
});

router.get('/:id', async (req, res) => {
  const rows = await query(`${bookSelect} WHERE b.id = ?`, [req.params.id]);
  if (!rows[0] || rows[0].status === 'removed') throw httpError(404, 'Book listing not found.');
  res.json({ book: rows[0] });
});

router.post('/', requireAuth, async (req, res) => {
  const data = bookSchema.parse(req.body);
  const [result] = await pool.execute(
    `INSERT INTO books (owner_id, title, author, isbn, category, condition_grade, description, cover_url, credit_price)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [req.user.id, data.title, data.author, data.isbn || null, data.category, data.condition, data.description, data.coverUrl || null, data.creditPrice]
  );
  const [book] = await query(`${bookSelect} WHERE b.id = ?`, [result.insertId]);
  res.status(201).json({ book });
});

router.put('/:id', requireAuth, async (req, res) => {
  const data = bookSchema.parse(req.body);
  const [result] = await pool.execute(
    `UPDATE books SET title = ?, author = ?, isbn = ?, category = ?, condition_grade = ?,
     description = ?, cover_url = ?, credit_price = ?
     WHERE id = ? AND owner_id = ? AND status = 'available'`,
    [data.title, data.author, data.isbn || null, data.category, data.condition, data.description, data.coverUrl || null, data.creditPrice, req.params.id, req.user.id]
  );
  if (!result.affectedRows) throw httpError(404, 'Available listing not found or you do not own it.');
  const [book] = await query(`${bookSelect} WHERE b.id = ?`, [req.params.id]);
  res.json({ book });
});

router.delete('/:id', requireAuth, async (req, res) => {
  const [result] = await pool.execute(
    "UPDATE books SET status = 'removed' WHERE id = ? AND owner_id = ? AND status = 'available'",
    [req.params.id, req.user.id]
  );
  if (!result.affectedRows) throw httpError(404, 'Available listing not found or you do not own it.');
  res.json({ message: 'Listing removed.' });
});

export default router;
