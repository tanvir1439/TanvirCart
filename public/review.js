const box = document.createElement('dialog');
box.className = 'reviews';
box.innerHTML = `
  <div class="r-head">
    <div><small>Customer Reviews</small><h3 id="review-title"></h3></div>
    <button type="button" id="review-close" aria-label="Close">✕</button>
  </div>
  <div class="r-body">
    <div id="review-summary"></div>
    <div id="review-list"></div>
    <form id="review-form">
      <strong>Rate this product</strong>
      <div class="stars">
        <input type="radio" name="rating" id="s5" value="5" checked><label for="s5" title="5">★</label>
        <input type="radio" name="rating" id="s4" value="4"><label for="s4" title="4">★</label>
        <input type="radio" name="rating" id="s3" value="3"><label for="s3" title="3">★</label>
        <input type="radio" name="rating" id="s2" value="2"><label for="s2" title="2">★</label>
        <input type="radio" name="rating" id="s1" value="1"><label for="s1" title="1">★</label>
      </div>
      <textarea name="comment" maxlength="500" placeholder="Share your experience..." aria-label="Your review"></textarea>
      <button class="r-submit">Submit Review</button>
      <p id="review-msg"></p>
    </form>
  </div>`;
document.body.append(box);

const reviewForm = document.getElementById('review-form');
const reviewMsg = document.getElementById('review-msg');
let reviewProduct;

const node = (tag, className, text) => {
  const el = document.createElement(tag);
  el.className = className;
  el.textContent = text || '';
  return el;
};
const stars = (n) => '★'.repeat(n) + '☆'.repeat(5 - n);

async function loadReviews() {
  const list = document.getElementById('review-list');
  const summary = document.getElementById('review-summary');
  summary.replaceChildren();
  const res = await fetch('/api/reviews/' + reviewProduct);
  const rows = await res.json();
  if (!res.ok) {
    list.textContent = rows.error;
    return;
  }
  if (!rows.length) {
    list.replaceChildren(node('p', 'r-empty', 'No reviews yet. Be the first!'));
    return;
  }
  const average = rows.reduce((sum, r) => sum + r.rating, 0) / rows.length;
  summary.append(
    node('span', 'r-score', average.toFixed(1)),
    node('span', 'r-stars', stars(Math.round(average))),
    node('span', 'r-count', `${rows.length} review(s)`)
  );
  list.replaceChildren(...rows.map((r) => {
    const item = node('div', 'r-item');
    const info = node('div', 'r-info');
    info.append(node('strong', '', r.name), node('div', 'r-stars', stars(r.rating)), node('p', '', r.comment));
    item.append(node('span', 'r-avatar', r.name.charAt(0).toUpperCase()), info);
    return item;
  }));
}

function openReviews(product) {
  reviewProduct = product.id;
  document.getElementById('review-title').textContent = product.name;
  document.getElementById('review-list').textContent = 'Loading...';
  reviewMsg.textContent = '';
  reviewForm.reset();
  box.showModal();
  loadReviews();
}

document.getElementById('review-close').onclick = () => box.close();

reviewForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(reviewForm));
  const res = await fetch('/api/reviews', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ product_id: reviewProduct, rating: Number(data.rating), comment: data.comment })
  });
  const result = await res.json();
  reviewMsg.textContent = res.ok ? 'Thank you for your review!' : result.error;
  if (res.ok) loadReviews();
});