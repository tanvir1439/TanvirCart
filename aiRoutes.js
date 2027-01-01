const express = require('express');
const db = require('./db');
const router = express.Router();

const MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
const hits = new Map();

router.post('/chat', async (req, res) => {
  const now = Date.now();
  const recent = (hits.get(req.ip) || []).filter((t) => now - t < 60000);
  if (recent.length >= 8) return res.status(429).json({ error: 'Please wait a minute' });
  hits.set(req.ip, [...recent, now]);

  const { message, history } = req.body || {};
  if (typeof message !== 'string' || !message.trim() || message.length > 500) {
    return res.status(400).json({ error: 'Write a question (max 500 characters)' });
  }

  try {
    const [products] = await db.query(
      `SELECT p.id, p.name, p.description, p.price, c.name AS category
       FROM products p JOIN categories c ON c.id = p.category_id
       WHERE p.stock > 0 LIMIT 100`
    );

    const rules = `You are the shop assistant of TanvirCart, an online store in Bangladesh.
Reply in the customer's language: Bangla, English or Banglish. Keep it short.
Recommend only products from this list. Prices are in Taka. Delivery charge is 80.
Payment is Cash on Delivery for now.
If you do not know something (size stock, delivery time, return policy), say so. Never invent it.
product_ids: up to 3 matching ids, or empty.
PRODUCTS: ${JSON.stringify(products)}`;

    const past = (Array.isArray(history) ? history.slice(-6) : [])
      .filter((h) => h && typeof h.text === 'string')
      .map((h) => ({
        role: h.role === 'model' ? 'model' : 'user',
        parts: [{ text: h.text.slice(0, 1000) }]
      }));

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': process.env.GEMINI_API_KEY
        },
        signal: AbortSignal.timeout(30000),
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: rules }] },
          contents: [...past, { role: 'user', parts: [{ text: message }] }],
          generationConfig: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: 'OBJECT',
              properties: {
                reply: { type: 'STRING' },
                product_ids: { type: 'ARRAY', items: { type: 'INTEGER' } }
              },
              required: ['reply', 'product_ids']
            }
          }
        })
      }
    );

    const data = await response.json();
    if (!response.ok) throw new Error(data.error?.message || 'Gemini error');

    const text = data.candidates[0].content.parts.filter((p) => !p.thought).map((p) => p.text).join('');
    const answer = JSON.parse(text);
    res.json({
      reply: answer.reply,
      products: products.filter((p) => answer.product_ids.includes(p.id)).slice(0, 3)
    });
  } catch (err) {
    console.error('AI:', err.message);
    res.status(500).json({ error: 'AI is not available right now' });
  }
});

module.exports = router;