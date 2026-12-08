const { Client } = require('pg');

const raw = process.env.DIRECT_URL || process.env.DATABASE_URL;
const c = new Client({ connectionString: raw, connectionTimeoutMillis: 10000 });

c.connect().then(() => {
  return c.query(`
    SELECT indexname, indexdef 
    FROM pg_indexes 
    WHERE tablename = 'Payment'
  `);
}).then((res) => {
  console.log('Индексы на Payment:');
  res.rows.forEach((r) => console.log(r.indexname, '->', r.indexdef));
}).catch((e) => console.error(e.message))
  .finally(() => c.end());
