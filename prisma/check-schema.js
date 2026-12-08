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
    
    // Проверяем все таблицы
    const tables = await c.query(`
      SELECT table_name FROM information_schema.tables
      WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
    `);
    console.log('📋 Таблицы:');
    console.table(tables.rows);
    
    // Проверяем columns для Payment
    const cols = await c.query(`
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'payment'
      ORDER BY ordinal_position
    `);
    console.log('\n📋 Columns Payment:');
    console.table(cols.rows);
    
    // Проверяем count
    const count = await c.query(`SELECT count(*)::int FROM "Payment"`);
    console.log(`\n📊 Count Payment: ${count.rows[0].count}`);
    
    // Проверяем данные
    const data = await c.query(`SELECT * FROM "Payment" LIMIT 5`);
    console.log('\n📋 Данные:');
    console.table(data.rows);
    
  } catch (e) {
    console.error('❌', e.message);
  } finally {
    await c.end();
  }
}

main();
