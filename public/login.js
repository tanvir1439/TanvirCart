document.querySelectorAll('form').forEach((form) => {
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const msg = form.querySelector('.msg');
    msg.textContent = 'Please wait...';
    try {
      const res = await fetch(form.dataset.url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.fromEntries(new FormData(form)))
      });
      const data = await res.json();
      if (!res.ok) {
        msg.textContent = data.error;
        return;
      }
      location.href = '/';
    } catch (err) {
      msg.textContent = 'Something went wrong';
    }
  });
});