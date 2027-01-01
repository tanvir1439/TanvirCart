require('dotenv').config();
const fs = require('fs');
const dotenv = require('dotenv');
const mysql = require('mysql2/promise');
const online = dotenv.parse(fs.readFileSync('.env.online'));

const tables = [
  `CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY, name VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE, phone VARCHAR(20),
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('customer','admin') NOT NULL DEFAULT 'customer',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)`,
  `CREATE TABLE IF NOT EXISTS categories (
    id INT AUTO_INCREMENT PRIMARY KEY, name VARCHAR(80) NOT NULL UNIQUE)`,
  `CREATE TABLE IF NOT EXISTS products (
    id INT AUTO_INCREMENT PRIMARY KEY, category_id INT NOT NULL,
    name VARCHAR(150) NOT NULL, description TEXT,
    price DECIMAL(10,2) NOT NULL, stock INT NOT NULL DEFAULT 0,
    image_url VARCHAR(255), created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (category_id) REFERENCES categories(id))`,
  `CREATE TABLE IF NOT EXISTS orders (
    id INT AUTO_INCREMENT PRIMARY KEY, user_id INT NOT NULL,
    total DECIMAL(10,2) NOT NULL, address VARCHAR(255) NOT NULL,
    phone VARCHAR(20) NOT NULL,
    payment_method ENUM('bkash','nagad','card','cod','online') NOT NULL,
    payment_status ENUM('pending','paid','failed') NOT NULL DEFAULT 'pending',
    status ENUM('placed','shipped','delivered','cancelled') NOT NULL DEFAULT 'placed',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, tran_id VARCHAR(40) UNIQUE,
    FOREIGN KEY (user_id) REFERENCES users(id))`,
  `CREATE TABLE IF NOT EXISTS order_items (
    id INT AUTO_INCREMENT PRIMARY KEY, order_id INT NOT NULL,
    product_id INT NOT NULL, quantity INT NOT NULL, price DECIMAL(10,2) NOT NULL,
    FOREIGN KEY (order_id) REFERENCES orders(id),
    FOREIGN KEY (product_id) REFERENCES products(id))`
];

async function main() {
  console.log('Connecting to local database...');
  const local = await mysql.createConnection({
    host: process.env.DB_HOST, user: process.env.DB_USER,
    password: process.env.DB_PASSWORD, database: process.env.DB_NAME,
    allowPublicKeyRetrieval: true
  });

  console.log('Connecting to online database...');
  const remote = await mysql.createConnection({
    host: online.DB_HOST, port: Number(online.DB_PORT),
    user: online.DB_USER, password: online.DB_PASSWORD,
    ssl: { minVersion: 'TLSv1.2' }
  });

  await remote.query('CREATE DATABASE IF NOT EXISTS tanvircart');
  await remote.query('USE tanvircart');
  for (const sql of tables) await remote.query(sql);

  for (const table of ['categories', 'products']) {
    const [rows] = await local.query(`SELECT * FROM ${table}`);
    for (const row of rows) await remote.query(`INSERT IGNORE INTO ${table} SET ?`, row);
    console.log(`${table}: ${rows.length} copied`);
  }
  await local.end();
  await remote.end();
  console.log('Done!');
}

main().catch((err) => {
  console.error('ERROR:', err.message);
  process.exit(1);
});