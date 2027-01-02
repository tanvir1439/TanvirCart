const express = require('express');
const db = require('./db');
const router = express.Router();

router.get('/reviews/:productId', async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT u.name, r.rating, r.comment FROM reviews r
       JOIN users u ON u.id = r.user_id
       WHERE r.product_id = ? ORDER BY r.id DESC`, [req.params.productId]);
    res.json(rows);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Could not load reviews' });
  }
});

router.post('/reviews', async (req, res) => {
  const user = req.session.user;
  if (!user) return res.status(401).json({ error: 'Please login first' });

  const { product_id, rating, comment } = req.body || {};
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return res.status(400).json({ error: 'Rating must be 1 to 5' });
  }
  try {
    const [bought] = await db.query(
      `SELECT 1 FROM orders o JOIN order_items i ON i.order_id = o.id
       WHERE o.user_id = ? AND i.product_id = ? AND o.status <> 'cancelled' LIMIT 1`,
      [user.id, product_id]);
    if (!bought.length) {
      return res.status(403).json({ error: 'Only buyers can review this product' });
    }
    const text = String(comment || '').slice(0, 500);
    await db.query(
      `INSERT INTO reviews (user_id, product_id, rating, comment) VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE rating = ?, comment = ?`,
      [user.id, product_id, rating, text, rating, text]);
    res.json({ ok: true });
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Could not save review' });
  }
});

module.exports = router;