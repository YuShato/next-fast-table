require('dotenv').config();
const { Client } = require('pg');

let connStr = (process.env.DATABASE_URL || '').replace(/"/g, '');
if (!connStr) connStr = (process.env.DIRECT_URL || '').replace(/"/g, '');
if (connStr && !connStr.includes('uselibpqcompat')) connStr += '&uselibpqcompat=true';

console.log('Connecting with:', connStr.substring(0, 80) + '...');

const cl = new Client({ connectionString: connStr, connectionTimeoutMillis: 15000 });

cl.connect().then(() => {
  console.log('✅ Connected');
  return cl.query('SELECT 1 as test');
}).then(r => {
  console.log('✅ SELECT works:', r.rows);
  return cl.query('INSERT INTO "Payment" ("userNumber","userYear","userCity","userName","userLink") VALUES ($1,$2,$3,$4,$5)', ['TEST-001', '2024', 'Москва', 'Тест Иван', 'https://test.ru']);
}).then(r => {
  console.log('✅ INSERT works:', r.rowCount);
  return cl.query('SELECT * FROM "Payment" WHERE "userNumber" = $1', ['TEST-001']);
}).then(r => {
  console.log('✅ Verified:', r.rows);
  return cl.query('DELETE FROM "Payment" WHERE "userNumber" = $1', ['TEST-001']);
}).then(() => {
  console.log('🧹 Cleanup done');
  return cl.end();
}).then(() => {
  console.log('✅ Disconnected');
}).catch(e => {
  console.error('❌ Error:', e.message);
  console.error('Stack:', e.stack);
});
