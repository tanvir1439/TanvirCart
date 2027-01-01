const express = require('express');
const multer = require('multer');
const path = require('path');
const crypto = require('crypto');
const db = require('./db');
const router = express.Router();

const TYPES = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/avif': '.avif' };
const upload = multer({
  storage: multer.diskStorage({
    destination: path.join(__dirname, 'public', 'images'),
    filename: (req, file, cb) => cb(null, crypto.randomUUID() + TYPES[file.mimetype])
  }),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, file, cb) => cb(null, Boolean(TYPES[file.mimetype]))
});

router.use((req, res, next) => {
  if (req.session.user?.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
  next();
});

const handle = (fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Something went wrong' });
  }
};

router.get('/categories', handle(async (req, res) => {
  const [rows] = await db.query('SELECT * FROM categories ORDER BY id');
  res.json(rows);
}));

router.post('/products', (req, res) => {
  upload.single('image')(req, res, handle(async () => {
    const { name, description, price, stock, category_id } = req.body || {};
    if (!req.file || !name || !(Number(price) > 0) || !category_id) {
      return res.status(400).json({ error: 'Name, price and image (max 2MB) required' });
    }
    await db.query(
      'INSERT INTO products (category_id, name, description, price, stock, image_url) VALUES (?, ?, ?, ?, ?, ?)',
      [category_id, name, description, price, Number(stock) || 0, '/images/' + req.file.filename]
    );
    res.json({ ok: true });
  }));
});

router.put('/products/:id', handle(async (req, res) => {
  const name = String(req.body.name || '').trim();
  const price = Number(req.body.price);
  const stock = Number(req.body.stock);
  if (!name || !(price > 0) || !Number.isInteger(stock) || stock < 0) {
    return res.status(400).json({ error: 'Invalid name, price or stock' });
  }
  await db.query('UPDATE products SET name = ?, price = ?, stock = ? WHERE id = ?',
    [name, price, stock, req.params.id]);
  res.json({ ok: true });
}));

router.delete('/products/:id', handle(async (req, res) => {
  try {
    await db.query('DELETE FROM products WHERE id = ?', [req.params.id]);
    res.json({ ok: true });
  } catch (err) {
    if (err.code !== 'ER_ROW_IS_REFERENCED_2') throw err;
    res.status(409).json({ error: 'This product has orders. Set stock to 0 instead.' });
  }
}));

router.get('/orders', handle(async (req, res) => {
  const [rows] = await db.query(
    `SELECT o.id, u.name, o.phone, o.address, o.total, o.status
     FROM orders o JOIN users u ON u.id = o.user_id ORDER BY o.id DESC`
  );
  res.json(rows);
}));

router.put('/orders/:id', handle(async (req, res) => {
  await db.query('UPDATE orders SET status = ? WHERE id = ?', [req.body.status, req.params.id]);
  res.json({ ok: true });
}));

module.exports = router;