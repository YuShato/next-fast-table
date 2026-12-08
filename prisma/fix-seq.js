require('dotenv').config();
const { Client } = require('pg');

const raw = (process.env.DIRECT_URL || process.env.DATABASE_URL).replace(/"/g, '');
const c = new Client({ connectionString: raw, connectionTimeoutMillis: 10000 });

c.connect().then(() => {
  return c.query(`
    SELECT COALESCE(MAX(id), 0) as max_id FROM "Payment";
  `);
}).then((res) => {
  const maxId = res.rows[0].max_id;
  const startVal = Math.max(maxId + 1, 1);
  console.log('Максимальный ID:', maxId, '-> sequence начнётся с:', startVal);
  return c.query(`
    CREATE SEQUENCE IF NOT EXISTS Payment_id_seq START ${startVal};
    SELECT setval('Payment_id_seq', ${startVal});
  `);
}).then(() => {
  console.log('Sequence создана');
}).catch((e) => console.error(e.message))
  .finally(() => c.end());
