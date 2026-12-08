const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const { Client } = require('pg');

const testUrl = process.env.DIRECT_URL.replace('/verceldb', '/seed_test');

const c = new Client({
  connectionString: testUrl + '?sslmode=no-verify&connect_timeout=15',
});
c.on('error', () => {});

c.connect()
  .then(() => c.query(`
    SELECT "userNumber", "userYear", "userCity", COUNT(*) as cnt 
    FROM "Payment" 
    GROUP BY "userNumber", "userYear", "userCity" 
    HAVING COUNT(*) > 1
    LIMIT 10
  `))
  .then((r) => {
    if (r.rows.length > 0) {
      console.log('Дубликаты в БД:');
      console.table(r.rows);
      return c.query(`DELETE FROM "Payment" a USING "Payment" b WHERE a."userNumber" = b."userNumber" AND a."userYear" = b."userYear" AND a."userCity" = b."userCity" AND a.id > b.id`);
    }
    return Promise.resolve();
  })
  .then(() => console.log('✅ Дубликаты удалены'))
  .then(() => c.query('SELECT count(*)::int AS count FROM "Payment"'))
  .then((r) => console.log(`📊 Записей: ${r.rows[0].count}`))
  .then(() => c.end())
  .catch((e) => console.error('❌', e.message));
