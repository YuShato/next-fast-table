require('dotenv').config();
const { neon } = require('@neondatabase/serverless');
const sql = neon(process.env.DATABASE_URL.replace(/"/g, ''));

sql`SELECT COUNT(*) FROM "Payment"`
  .then(r => console.log('Total:', r[0].count))
  .catch(e => console.error(e.message));
