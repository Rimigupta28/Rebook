import { Router } from 'express';
import { z } from 'zod';
import { pool, query, withTransaction } from '../db/pool.js';
import { requireAuth } from '../middleware/auth.js';
import { httpError } from '../middleware/errors.js';
import { canCompleteExchange, canReserveCredits, validateExchangeRequest } from '../domain/exchangeRules.js';

const router = Router();
router.use(requireAuth);

const exchangeSelect = `SELECT e.*, b.title AS book_title, b.author AS book_author, b.cover_url AS book_cover,
  ob.title AS offered_title, ob.author AS offered_author, requester.name AS requester_name,
  owner.name AS owner_name FROM exchange_requests e
  JOIN books b ON b.id = e.book_id LEFT JOIN books ob ON ob.id = e.offered_book_id
  JOIN users requester ON requester.id = e.requester_id JOIN users owner ON owner.id = e.owner_id`;

router.get('/', async (req, res) => {
  const exchanges = await query(
    `${exchangeSelect} WHERE e.requester_id = ? OR e.owner_id = ? ORDER BY e.created_at DESC`,
    [req.user.id, req.user.id]
  );
  const reviewedIds = await query(
    'SELECT exchange_id FROM reviews WHERE reviewer_id = ?',
    [req.user.id]
  );
  const reviewed = new Set(reviewedIds.map((row) => Number(row.exchange_id)));
  for (const exchange of exchanges) exchange.reviewed_by_me = reviewed.has(Number(exchange.id));
  res.json({ exchanges });
});

router.post('/', async (req, res) => {
  const data = z.object({
    bookId: z.coerce.number().int().positive(),
    type: z.enum(['credits', 'swap']),
    offeredBookId: z.coerce.number().int().positive().optional()
  }).parse(req.body);

  const exchangeId = await withTransaction(async (connection) => {
    const [books] = await connection.execute(
      'SELECT id, owner_id, status, credit_price FROM books WHERE id = ? FOR UPDATE',
      [data.bookId]
    );
    const book = books[0];
    if (!book || book.status !== 'available') throw httpError(409, 'This book is no longer available.');
    const validation = validateExchangeRequest({
      requesterId: req.user.id, ownerId: book.owner_id, type: data.type, offeredBookId: data.offeredBookId
    });
    if (validation) throw httpError(400, validation);

    let offeredBookId = null;
    if (data.type === 'swap') {
      const [offers] = await connection.execute(
        'SELECT id, owner_id, status FROM books WHERE id = ? FOR UPDATE',
        [data.offeredBookId]
      );
      if (!offers[0] || Number(offers[0].owner_id) !== Number(req.user.id) || offers[0].status !== 'available') {
        throw httpError(400, 'Choose one of your available books to offer.');
      }
      offeredBookId = offers[0].id;
    }
    const [dupes] = await connection.execute(
      `SELECT id FROM exchange_requests WHERE requester_id = ? AND book_id = ?
       AND status IN ('pending', 'accepted') LIMIT 1`,
      [req.user.id, data.bookId]
    );
    if (dupes.length) throw httpError(409, 'You already have an active request for this book.');

    const [result] = await connection.execute(
      `INSERT INTO exchange_requests
       (requester_id, owner_id, book_id, offered_book_id, exchange_type, credit_amount)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [req.user.id, book.owner_id, data.bookId, offeredBookId, data.type, data.type === 'credits' ? book.credit_price : 0]
    );
    return result.insertId;
  });
  const [exchange] = await query(`${exchangeSelect} WHERE e.id = ?`, [exchangeId]);
  res.status(201).json({ exchange });
});

router.post('/:id/accept', async (req, res) => {
  await withTransaction(async (connection) => {
    const [rows] = await connection.execute('SELECT * FROM exchange_requests WHERE id = ? FOR UPDATE', [req.params.id]);
    const exchange = rows[0];
    if (!exchange || Number(exchange.owner_id) !== Number(req.user.id)) throw httpError(404, 'Request not found.');
    if (exchange.status !== 'pending') throw httpError(409, 'This request is no longer pending.');

    const [books] = await connection.execute('SELECT id, status FROM books WHERE id = ? FOR UPDATE', [exchange.book_id]);
    if (!books[0] || books[0].status !== 'available') throw httpError(409, 'This book has already been reserved.');
    if (exchange.offered_book_id) {
      const [offered] = await connection.execute('SELECT id, owner_id, status FROM books WHERE id = ? FOR UPDATE', [exchange.offered_book_id]);
      if (!offered[0] || Number(offered[0].owner_id) !== Number(exchange.requester_id) || offered[0].status !== 'available') {
        throw httpError(409, 'The offered book is no longer available.');
      }
    }
    if (exchange.exchange_type === 'credits') {
      const [requesters] = await connection.execute('SELECT credit_balance FROM users WHERE id = ? FOR UPDATE', [exchange.requester_id]);
      if (!requesters[0] || !canReserveCredits(requesters[0].credit_balance, exchange.credit_amount)) {
        throw httpError(409, 'The requester no longer has enough credits.');
      }
      const [debit] = await connection.execute(
        'UPDATE users SET credit_balance = credit_balance - ? WHERE id = ? AND credit_balance >= ?',
        [exchange.credit_amount, exchange.requester_id, exchange.credit_amount]
      );
      if (!debit.affectedRows) throw httpError(409, 'The requester no longer has enough credits.');
      await connection.execute(
        `INSERT INTO wallet_ledger (user_id, amount, entry_type, reference_type, reference_id, note)
         VALUES (?, ?, 'exchange_hold', 'exchange', ?, 'Credits reserved for an accepted exchange')`,
        [exchange.requester_id, -exchange.credit_amount, exchange.id]
      );
    }
    await connection.execute("UPDATE books SET status = 'reserved' WHERE id = ?", [exchange.book_id]);
    if (exchange.offered_book_id) {
      await connection.execute("UPDATE books SET status = 'reserved' WHERE id = ?", [exchange.offered_book_id]);
    }
    await connection.execute(
      "UPDATE exchange_requests SET status = 'declined' WHERE book_id = ? AND id <> ? AND status = 'pending'",
      [exchange.book_id, exchange.id]
    );
    if (exchange.offered_book_id) {
      await connection.execute(
        "UPDATE exchange_requests SET status = 'declined' WHERE book_id = ? AND id <> ? AND status = 'pending'",
        [exchange.offered_book_id, exchange.id]
      );
    }
    await connection.execute(
      "UPDATE exchange_requests SET status = 'accepted', accepted_at = CURRENT_TIMESTAMP WHERE id = ? AND status = 'pending'",
      [exchange.id]
    );
  });
  const [exchange] = await query(`${exchangeSelect} WHERE e.id = ?`, [req.params.id]);
  res.json({ exchange });
});

router.post('/:id/decline', async (req, res) => {
  const [result] = await pool.execute(
    "UPDATE exchange_requests SET status = 'declined' WHERE id = ? AND owner_id = ? AND status = 'pending'",
    [req.params.id, req.user.id]
  );
  if (!result.affectedRows) throw httpError(409, 'This request is unavailable or no longer pending.');
  res.json({ message: 'Request declined.' });
});

router.post('/:id/cancel', async (req, res) => {
  const [result] = await pool.execute(
    "UPDATE exchange_requests SET status = 'declined' WHERE id = ? AND requester_id = ? AND status = 'pending'",
    [req.params.id, req.user.id]
  );
  if (!result.affectedRows) throw httpError(409, 'Only your pending requests can be cancelled.');
  res.json({ message: 'Request cancelled.' });
});

router.post('/:id/confirm', async (req, res) => {
  await withTransaction(async (connection) => {
    const [rows] = await connection.execute('SELECT * FROM exchange_requests WHERE id = ? FOR UPDATE', [req.params.id]);
    const exchange = rows[0];
    if (!exchange || ![Number(exchange.requester_id), Number(exchange.owner_id)].includes(Number(req.user.id))) {
      throw httpError(404, 'Exchange not found.');
    }
    if (exchange.status !== 'accepted') throw httpError(409, 'Only accepted exchanges can be confirmed.');
    const isRequester = Number(req.user.id) === Number(exchange.requester_id);
    if ((isRequester && exchange.requester_confirmed) || (!isRequester && exchange.owner_confirmed)) {
      throw httpError(409, 'You have already confirmed this handover.');
    }
    const requesterConfirmed = isRequester ? true : Boolean(exchange.requester_confirmed);
    const ownerConfirmed = isRequester ? Boolean(exchange.owner_confirmed) : true;
    await connection.execute(
      `UPDATE exchange_requests SET requester_confirmed = ?, owner_confirmed = ? WHERE id = ?`,
      [requesterConfirmed, ownerConfirmed, exchange.id]
    );
    if (!canCompleteExchange({ status: exchange.status, requesterConfirmed, ownerConfirmed })) return;

    if (exchange.exchange_type === 'credits') {
      await connection.execute(
        'UPDATE users SET credit_balance = credit_balance + ? WHERE id = ?',
        [exchange.credit_amount, exchange.owner_id]
      );
      await connection.execute(
        `INSERT INTO wallet_ledger (user_id, amount, entry_type, reference_type, reference_id, note)
         VALUES (?, ?, 'exchange_award', 'exchange', ?, 'Credits awarded after both parties confirmed handover')`,
        [exchange.owner_id, exchange.credit_amount, exchange.id]
      );
    }
    await connection.execute("UPDATE books SET status = 'exchanged' WHERE id = ?", [exchange.book_id]);
    if (exchange.offered_book_id) {
      await connection.execute("UPDATE books SET status = 'exchanged' WHERE id = ?", [exchange.offered_book_id]);
    }
    const [updated] = await connection.execute(
      `UPDATE exchange_requests SET status = 'completed', completed_at = CURRENT_TIMESTAMP
       WHERE id = ? AND status = 'accepted' AND requester_confirmed = 1 AND owner_confirmed = 1`,
      [exchange.id]
    );
    if (!updated.affectedRows) throw httpError(409, 'This exchange was already completed.');
  });
  const [exchange] = await query(`${exchangeSelect} WHERE e.id = ?`, [req.params.id]);
  res.json({ exchange });
});

export default router;
