const box = document.createElement('dialog');
box.className = 'reviews';
box.innerHTML = `
  <h3 id="review-title"></h3>
  <div id="review-list"></div>
  <form id="review-form">
    <select name="rating">
      <option value="5">★★★★★</option><option value="4">★★★★</option>
      <option value="3">★★★</option><option value="2">★★</option><option value="1">★</option>
    </select>
    <input name="comment" maxlength="500" placeholder="Write your review">
    <button>Submit</button>
  </form>
  <p id="review-msg"></p>
  <button type="button" id="review-close">Close</button>`;
document.body.append(box);

const reviewForm = document.getElementById('review-form');
const reviewMsg = document.getElementById('review-msg');
let reviewProduct;

async function loadReviews() {
  const list = document.getElementById('review-list');
  const res = await fetch('/api/reviews/' + reviewProduct);
  const rows = await res.json();
  if (!res.ok) {
    list.textContent = rows.error;
    return;
  }
  list.replaceChildren(...rows.map((r) => {
    const p = document.createElement('p');
    p.textContent = `${'★'.repeat(r.rating)} ${r.name}: ${r.comment}`;
    return p;
  }));
  if (!rows.length) list.textContent = 'No reviews yet.';
}

function openReviews(product) {
  reviewProduct = product.id;
  document.getElementById('review-title').textContent = product.name;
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
  reviewMsg.textContent = res.ok ? 'Thank you!' : result.error;
  if (res.ok) loadReviews();
});