const chatHistory = [];
const panel = document.createElement('div');
panel.className = 'chat';
panel.hidden = true;
panel.innerHTML = `
  <div class="chat-head"><strong>TanvirCart AI</strong><button type="button" id="chat-close">✕</button></div>
  <div class="chat-log" id="chat-log"></div>
  <form id="chat-form">
    <input id="chat-input" maxlength="500" placeholder="Bangla / English / Banglish..." required>
    <button>Send</button>
  </form>`;

const opener = document.createElement('button');
opener.className = 'chat-open';
opener.textContent = 'Ask AI';
document.body.append(panel, opener);

const log = document.getElementById('chat-log');
const chatInput = document.getElementById('chat-input');
const toggle = (show) => { panel.hidden = !show; opener.hidden = show; };
opener.onclick = () => toggle(true);
document.getElementById('chat-close').onclick = () => toggle(false);
document.querySelector('nav a[href="#ask"]')?.addEventListener('click', (e) => {
  e.preventDefault();
  toggle(true);
});

function bubble(text, who) {
  const el = document.createElement('div');
  el.className = 'bubble ' + who;
  el.textContent = text;
  log.append(el);
  log.scrollTop = log.scrollHeight;
  return el;
}

document.getElementById('chat-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const message = chatInput.value.trim();
  if (!message) return;
  chatInput.value = '';
  bubble(message, 'me');
  const wait = bubble('...', 'bot');

  try {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, history: chatHistory })
    });
    const data = await res.json();
    if (!res.ok) {
      wait.textContent = data.error;
      return;
    }
    wait.textContent = data.reply;
    chatHistory.push({ role: 'user', text: message }, { role: 'model', text: data.reply });
    data.products.forEach((p) => {
      const item = bubble(`${p.name}, ৳${Number(p.price)} `, 'bot');
      const add = document.createElement('button');
      add.textContent = 'Add to Bag';
      add.onclick = () => addToBag(p.id);
      item.append(add);
    });
    log.scrollTop = log.scrollHeight;
  } catch (err) {
    wait.textContent = 'Something went wrong';
  }
});