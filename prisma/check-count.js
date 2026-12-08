require('dotenv').config();
const { Client } = require('pg');
const cl = new Client({
  connectionString: process.env.DIRECT_URL.replace(/"/g,''),
  connectionTimeoutMillis: 15000
});
cl.connect()
  .then(() => cl.query('SELECT COUNT(*) FROM "Payment"'))
  .then(r => {
    console.log('Total in DB:', r.rows[0].count);
    cl.query('SELECT "userNumber","userYear","userCity" FROM "Payment" ORDER BY id DESC LIMIT 1')
      .then(r2 => {
        console.log('Last record:', r2.rows[0]);
        cl.end();
      });
  })
  .catch(e => { console.error(e.message); process.exit(1); });
