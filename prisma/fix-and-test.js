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
    
    // Фиксим sequence через pg_get_serial_sequence
    await c.query(`SELECT setval(pg_get_serial_sequence('"Payment"', 'id'), (SELECT GREATEST(MAX(id), 1) + 1 FROM "Payment"))`);
    console.log('✅ Sequence фикснута');
    
    // Тестируем вставку
    await c.query(`
      INSERT INTO "Payment" ("userNumber","userYear","userCity","userName","userLink")
      VALUES ('TEST-OK', '2000', 'Москва', 'Test', 'https://test.ru')
    `);
    console.log('✅ Вставка успешна');
    
    // Тестируем seed-update
    const xlsx = require('xlsx');
    const fs = require('fs');
    
    const fileBuffer = fs.readFileSync(path.join(__dirname, 'new-data.xlsx'));
    const myData = xlsx.read(fileBuffer, { type: 'buffer' });
    const sheet = myData.Sheets[myData.SheetNames[0]];
    let jsonData = xlsx.utils.sheet_to_json(sheet);
    
    jsonData.forEach((item) => {
      item.userYear = item.userYear == null ? null : String(item.userYear);
    });
    
    const numbers = jsonData.map((r) => r.userNumber ?? null);
    const years = jsonData.map((r) => r.userYear ?? null);
    const cities = jsonData.map((r) => r.userCity ?? null);
    const names = jsonData.map((r) => r.userName ?? null);
    const links = jsonData.map((r) => r.userLink ?? null);
    
    const sql = `
      INSERT INTO "Payment" ("userNumber","userYear","userCity","userName","userLink")
      SELECT * FROM unnest($1::text[], $2::text[], $3::text[], $4::text[], $5::text[])
      ON CONFLICT ("userNumber", "userYear", "userCity") DO NOTHING`;
    
    await c.query(sql, [numbers, years, cities, names, links]);
    console.log('✅ Seed-update выполнен');
    
    const r = await c.query('SELECT count(*)::int AS count FROM "Payment"');
    console.log(`\n📊 Итого: ${r.rows[0].count} записей`);
    
    const tests = await c.query(`
      SELECT "userNumber", "userYear", "userCity" 
      FROM "Payment" 
      WHERE "userNumber" LIKE 'TEST%'
      ORDER BY "userNumber"
    `);
    console.log('\n🔍 TEST записи:');
    console.table(tests.rows);
    
  } catch (e) {
    console.error('❌', e.message);
  } finally {
    await c.end();
  }
}

main();
