const express = require('express');
const crypto = require('crypto');
const db = require('./db');
const router = express.Router();
const DELIVERY = 80;
const SSL = 'https://sandbox.sslcommerz.com';
const BASE = process.env.BASE_URL || 'http://localhost:3000';

// পেমেন্ট না হলে অর্ডার বাতিল করে stock ফেরত দেয়
async function release(tranId) {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [rows] = await conn.query(
      "SELECT id FROM orders WHERE tran_id = ? AND payment_status = 'pending' FOR UPDATE", [tranId]);
    if (rows[0]) {
      await conn.query(
        `UPDATE products p JOIN order_items i ON i.product_id = p.id
         SET p.stock = p.stock + i.quantity WHERE i.order_id = ?`, [rows[0].id]);
      await conn.query(
        "UPDATE orders SET payment_status = 'failed', status = 'cancelled' WHERE id = ?", [rows[0].id]);
    }
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

async function startPayment(user, order) {
  const [[customer]] = await db.query('SELECT email FROM users WHERE id = ?', [user.id]);
  const response = await fetch(`${SSL}/gwprocess/v4/api.php`, {
    method: 'POST',
    signal: AbortSignal.timeout(20000),
    body: new URLSearchParams({
      store_id: process.env.SSL_STORE_ID,
      store_passwd: process.env.SSL_STORE_PASSWORD,
      total_amount: order.total,
      currency: 'BDT',
      tran_id: order.tranId,
      success_url: `${BASE}/api/payment/success`,
      fail_url: `${BASE}/api/payment/fail`,
      cancel_url: `${BASE}/api/payment/cancel`,
      cus_name: user.name,
      cus_email: customer.email,
      cus_phone: order.phone,
      cus_add1: order.address,
      cus_city: 'Dhaka',
      cus_country: 'Bangladesh',
      shipping_method: 'NO',
      product_name: 'TanvirCart order',
      product_category: 'General',
      product_profile: 'general'
    })
  });
  const data = await response.json();
  if (data.status !== 'SUCCESS') throw new Error(data.failedreason || 'Payment init failed');
  return data.GatewayPageURL;
}

router.post('/orders', async (req, res) => {
  if (!req.session.user) return res.status(401).json({ error: 'Please login first' });

  const { items, address, phone, payment_method } = req.body || {};
  const validItems = Array.isArray(items) && items.length > 0 && items.every(
    (i) => Number.isInteger(i.id) && Number.isInteger(i.quantity) && i.quantity > 0);
  if (!validItems || !address || !phone || !['cod', 'online'].includes(payment_method)) {
    return res.status(400).json({ error: 'Please fill in all details' });
  }

  const tranId = 'TC' + crypto.randomBytes(12).toString('hex');
  let total = DELIVERY;
  let orderId;
  let conn;
  try {
    conn = await db.getConnection();
    await conn.beginTransaction();
    const lines = [];
    for (const item of items) {
      const [rows] = await conn.query(
        'SELECT name, price, stock FROM products WHERE id = ? FOR UPDATE', [item.id]);
      const product = rows[0];
      if (!product || product.stock < item.quantity) {
        await conn.rollback();
        return res.status(400).json({ error: `Not enough stock: ${product ? product.name : item.id}` });
      }
      total += Number(product.price) * item.quantity;
      lines.push([item.id, item.quantity, product.price]);
    }
    const [order] = await conn.query(
      'INSERT INTO orders (user_id, total, address, phone, payment_method, tran_id) VALUES (?, ?, ?, ?, ?, ?)',
      [req.session.user.id, total, address, phone, payment_method, tranId]);
    orderId = order.insertId;
    for (const [productId, quantity, price] of lines) {
      await conn.query(
        'INSERT INTO order_items (order_id, product_id, quantity, price) VALUES (?, ?, ?, ?)',
        [orderId, productId, quantity, price]);
      await conn.query('UPDATE products SET stock = stock - ? WHERE id = ?', [quantity, productId]);
    }
    await conn.commit();
  } catch (err) {
    if (conn) await conn.rollback();
    console.error(err.message);
    return res.status(500).json({ error: 'Order failed' });
  } finally {
    if (conn) conn.release();
  }

  if (payment_method === 'cod') return res.json({ orderId, total });
  try {
    const url = await startPayment(req.session.user, { total, tranId, phone, address });
    res.json({ url });
  } catch (err) {
    console.error('SSL:', err.message);
    await release(tranId).catch((e) => console.error(e.message));
    res.status(502).json({ error: 'Online payment is not available right now' });
  }
});

router.post('/payment/success', async (req, res) => {
  try {
    const query = new URLSearchParams({
      val_id: req.body.val_id || '',
      store_id: process.env.SSL_STORE_ID,
      store_passwd: process.env.SSL_STORE_PASSWORD,
      format: 'json'
    });
    const check = await (await fetch(`${SSL}/validator/api/validationserverAPI.php?${query}`)).json();
    const [[order]] = await db.query('SELECT id, total FROM orders WHERE tran_id = ?', [check.tran_id || '']);
    const paid = order && ['VALID', 'VALIDATED'].includes(check.status) &&
      Math.abs(Number(check.amount) - Number(order.total)) < 0.01;
    if (!paid) return res.redirect(303, '/payment.html?status=failed');
    await db.query(
      "UPDATE orders SET payment_status = 'paid' WHERE id = ? AND payment_status = 'pending'", [order.id]);
    res.redirect(303, '/payment.html?status=success');
  } catch (err) {
    console.error('SSL:', err.message);
    res.redirect(303, '/payment.html?status=failed');
  }
});

router.post(['/payment/fail', '/payment/cancel'], async (req, res) => {
  await release(req.body.tran_id || '').catch((e) => console.error(e.message));
  res.redirect(303, '/payment.html?status=failed');
});

module.exports = router;