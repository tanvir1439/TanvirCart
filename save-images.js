const fs = require('fs');
const path = require('path');
const SITE = 'https://tanvircart.onrender.com';

async function main() {
  const products = await (await fetch(`${SITE}/api/products`)).json();
  for (const p of products) {
    if (!p.image_url) continue;
    const file = path.join(__dirname, 'public', 'images', path.basename(p.image_url));
    if (fs.existsSync(file)) continue;
    const res = await fetch(new URL(p.image_url, SITE));
    if (!res.ok) {
      console.log('MISSING:', p.name);
      continue;
    }
    fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
    console.log('Saved:', p.name);
  }
  console.log('Done!');
}

main().catch((err) => console.error(err.message));