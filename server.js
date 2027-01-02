require('dotenv').config();
const express = require('express');
const path = require('path');
const session = require('express-session');
const MySQLStore = require('express-mysql-session')(session);
const db = require('./db');
const authRoutes = require('./authRoutes');
const orderRoutes = require('./orderRoutes');
const adminRoutes = require('./adminRoutes');
const aiRoutes = require('./aiRoutes');
const reviewRoutes = require('./reviewRoutes');

const app = express();
const PORT = process.env.PORT || 3000;
app.set('trust proxy', 1);

const store = new MySQLStore({}, db);

app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(express.static(path.join(__dirname, 'public')));
app.use(session({
  store,
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 24 * 60 * 60 * 1000
  }
}));

app.use('/api', authRoutes);
app.use('/api', orderRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api', aiRoutes);
app.use('/api', reviewRoutes);

app.get('/api/products', async (req, res) => {
  try {
    const words = String(req.query.q || '').trim().split(/\s+/).filter(Boolean);
    const category = String(req.query.category || '');
    const where = [];
    const params = [];

    for (const word of words) {
      where.push('(p.name LIKE ? OR p.description LIKE ? OR c.name LIKE ?)');
      const like = `%${word}%`;
      params.push(like, like, like);
    }
    if (category) {
      where.push('c.name = ?');
      params.push(category);
    }

    const [rows] = await db.query(
      `SELECT p.id, p.name, p.description, p.price, p.stock, p.image_url,
              c.name AS category
       FROM products p
       JOIN categories c ON c.id = p.category_id
       ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
       ORDER BY p.id`,
      params
    );
    res.json(rows);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Could not load products' });
  }
});

app.listen(PORT, () => {
  console.log(`TanvirCart running: http://localhost:${PORT}`);
});