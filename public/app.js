const grid = document.getElementById('grid');
const bagCount = document.getElementById('bag-count');
const form = document.getElementById('ask');
const searchInput = document.getElementById('search');
const categorySelect = document.getElementById('category');

function getBag() {
  return JSON.parse(localStorage.getItem('bag') || '{}');
}

function updateCount() {
  bagCount.textContent = Object.values(getBag()).reduce((a, b) => a + b, 0);
}

function addToBag(id) {
  const bag = getBag();
  bag[id] = (bag[id] || 0) + 1;
  localStorage.setItem('bag', JSON.stringify(bag));
  updateCount();
}

function make(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text) el.textContent = text;
  return el;
}

function productCard(p) {
  const card = make('article', 'card');
  const photo = make('div', 'photo');

  if (p.image_url) {
    const img = make('img');
    img.loading = 'lazy';
    img.alt = p.name;
    img.src = p.image_url;
    photo.append(img);
  } else {
    photo.textContent = 'Photo coming soon';
  }

  const row = make('div', 'row');
  const button = make('button', '', 'Add to Bag');
  button.addEventListener('click', () => addToBag(p.id));
  row.append(make('strong', '', '৳' + Number(p.price).toLocaleString('en-IN')), button);

  card.append(photo, make('h3', '', p.name), make('p', '', p.description), row);
  const reviewButton = make('button', 'review-link', 'Reviews');
reviewButton.addEventListener('click', () => openReviews(p));
card.append(reviewButton);
  return card;
}

async function loadProducts() {
  const params = new URLSearchParams({
    q: searchInput.value,
    category: categorySelect.value
  });
  try {
    const res = await fetch('/api/products?' + params);
    if (!res.ok) throw new Error('Request failed');
    const products = await res.json();
    if (products.length === 0) {
      grid.textContent = 'No products found.';
      return;
    }
    grid.replaceChildren(...products.map(productCard));
  } catch (err) {
    grid.textContent = 'Could not load products.';
  }
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  loadProducts();
});
categorySelect.addEventListener('change', loadProducts);

updateCount();
loadProducts();

fetch('/api/me')
  .then((res) => res.json())
  .then(({ user }) => {
    if (!user) return;
    const link = document.getElementById('account');
    link.textContent = `Logout (${user.name})`;
    link.href = '#';
    link.addEventListener('click', async (e) => {
      e.preventDefault();
      await fetch('/api/logout', { method: 'POST' });
      location.reload();
    });
  });