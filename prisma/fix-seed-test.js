const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const { Client } = require('pg');

const testUrl = process.env.DIRECT_URL.replace('/verceldb', '/seed_test');

const c = new Client({
  connectionString: testUrl + '?sslmode=no-verify&connect_timeout=15',
});
c.on('error', () => {});

c.connect()
  .then(() => c.query(`DELETE FROM "Payment" a USING "Payment" b WHERE a."userNumber" = b."userNumber" AND a."userYear" = b."userYear" AND a."userCity" = b."userCity" AND a.id > b.id`))
  .then(() => console.log('✅ Duplicates removed'))
  .then(() => c.query(`CREATE UNIQUE INDEX IF NOT EXISTS payment_unique_idx ON "Payment" ("userNumber", "userYear", "userCity")`))
  .then(() => console.log('✅ Index created'))
  .then(() => c.query('SELECT count(*)::int AS count FROM "Payment"'))
  .then((r) => console.log(`📊 Records: ${r.rows[0].count}`))
  .then(() => c.end())
  .catch((e) => console.error('❌', e.message));
