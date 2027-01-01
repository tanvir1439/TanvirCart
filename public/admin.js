const msg = document.getElementById('msg');
const addForm = document.getElementById('add-form');

function el(tag, props = {}) {
  return Object.assign(document.createElement(tag), props);
}

async function api(url, options) {
  const res = await fetch(url, options);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error);
  return data;
}

const send = (url, method, body) => api(url, {
  method,
  headers: { 'Content-Type': 'application/json' },
  body: body && JSON.stringify(body)
});

const run = async (task) => {
  try {
    await task();
    msg.textContent = 'Done';
    await load();
  } catch (err) {
    msg.textContent = err.message;
  }
};

async function load() {
  const [categories, products, orders] = await Promise.all([
    api('/api/admin/categories'), api('/api/products'), api('/api/admin/orders')
  ]);

  document.getElementById('categories').replaceChildren(
    ...categories.map((c) => el('option', { value: c.id, textContent: c.name }))
  );

  document.getElementById('products').replaceChildren(...products.map((p) => {
    const row = el('div', { className: 'line' });
    const name = el('input', { value: p.name, ariaLabel: 'Name' });
    const price = el('input', { type: 'number', value: p.price, ariaLabel: 'Price' });
    const stock = el('input', { type: 'number', value: p.stock, ariaLabel: 'Stock' });
    const save = el('button', { textContent: 'Save' });
    const remove = el('button', { textContent: 'Delete' });
    save.onclick = () => run(() => send(`/api/admin/products/${p.id}`, 'PUT',
      { name: name.value, price: price.value, stock: Number(stock.value) }));
    remove.onclick = () => {
      if (confirm(`Delete ${p.name}?`)) run(() => send(`/api/admin/products/${p.id}`, 'DELETE'));
    };
    row.append(name, price, stock, save, remove);
    return row;
  }));

  document.getElementById('orders').replaceChildren(...orders.map((o) => {
    const row = el('div', { className: 'line' });
    const status = el('select');
    ['placed', 'shipped', 'delivered', 'cancelled'].forEach((s) => status.add(new Option(s, s)));
    status.value = o.status;
    status.onchange = () => run(() => send(`/api/admin/orders/${o.id}`, 'PUT', { status: status.value }));
    row.append(el('span', {
      textContent: `#${o.id} ${o.name}, ${o.phone}, ${o.address}, ৳${o.total}`
    }), status);
    return row;
  }));
}

addForm.onsubmit = (e) => {
  e.preventDefault();
  run(async () => {
    await api('/api/admin/products', { method: 'POST', body: new FormData(addForm) });
    addForm.reset();
  });
};

load().catch((err) => { msg.textContent = err.message; });