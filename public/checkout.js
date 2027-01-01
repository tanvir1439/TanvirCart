const itemsBox = document.getElementById('items');
const totalBox = document.getElementById('total');
const orderForm = document.getElementById('order-form');
const msg = document.getElementById('msg');
let products = [];

const getBag = () => JSON.parse(localStorage.getItem('bag') || '{}');

function changeQuantity(id, change) {
  const bag = getBag();
  bag[id] = (bag[id] || 0) + change;
  if (bag[id] <= 0) delete bag[id];
  localStorage.setItem('bag', JSON.stringify(bag));
  render();
}

function makeButton(text, onClick) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = text;
  button.addEventListener('click', onClick);
  return button;
}

function render() {
  const bag = getBag();
  const rows = [];
  let total = 80;

  products.filter((p) => bag[p.id]).forEach((p) => {
    total += Number(p.price) * bag[p.id];
    const row = document.createElement('div');
    row.className = 'line';
    const name = document.createElement('span');
    name.textContent = `${p.name} × ${bag[p.id]} = ৳${Number(p.price) * bag[p.id]}`;
    row.append(name, makeButton('−', () => changeQuantity(p.id, -1)),
      makeButton('+', () => changeQuantity(p.id, 1)));
    rows.push(row);
  });

  itemsBox.replaceChildren(...rows);
  if (!rows.length) itemsBox.textContent = 'Your bag is empty.';
  totalBox.textContent = rows.length ? `Total: ৳${total}` : '';
}

orderForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const bag = getBag();
  const items = products.filter((p) => bag[p.id]).map((p) => ({ id: p.id, quantity: bag[p.id] }));
  if (!items.length) {
    msg.textContent = 'Your bag is empty.';
    return;
  }
  const data = Object.fromEntries(new FormData(orderForm));
  try {
    const res = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: data.phone, address: data.address, payment_method: data.payment, items })
    });
    const result = await res.json();
    if (!res.ok) {
      msg.textContent = result.error;
      return;
    }
    if (result.url) {
      location.href = result.url;
      return;
    }
    if (result.url) {
  location.href = result.url;
  return;
}
    localStorage.removeItem('bag');
    orderForm.reset();
    render();
    msg.textContent = `Order #${result.orderId} placed. Total ৳${result.total}`;
  } catch (err) {
    msg.textContent = 'Something went wrong';
  }
});

fetch('/api/products')
  .then((res) => res.json())
  .then((data) => {
    products = data;
    render();
  })
  .catch(() => { itemsBox.textContent = 'Could not load your bag.'; });