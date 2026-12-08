const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const { Client } = require('pg');

const testUrl = process.env.DIRECT_URL.replace('/verceldb', '/seed_test');

async function main() {
  const c = new Client({
    connectionString: testUrl + '?sslmode=no-verify&connect_timeout=15',
  });
  c.on('error', () => {});
  
  try {
    await c.connect();
    
    // Удаляем TEST записи
    await c.query(`DELETE FROM "Payment" WHERE "userNumber" LIKE 'TEST%'`);
    console.log('✅ TEST записи удалены');
    
    const r = await c.query('SELECT count(*)::int AS count FROM "Payment"');
    console.log(`📊 Осталось: ${r.rows[0].count} записей`);
    
  } catch (e) {
    console.error('❌', e.message);
  } finally {
    await c.end();
  }
}

main();
