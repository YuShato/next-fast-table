const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const { Client } = require('pg');
const xlsx = require('xlsx');
const fs = require('fs');

const testUrl = process.env.DIRECT_URL.replace('/verceldb', '/seed_test');

async function main() {
  const c = new Client({
    connectionString: testUrl + '?sslmode=no-verify&connect_timeout=15',
  });
  c.on('error', () => {});
  
  try {
    await c.connect();
    
    // Читаем Excel
    const fileBuffer = fs.readFileSync(path.join(__dirname, 'new-data.xlsx'));
    const myData = xlsx.read(fileBuffer, { type: 'buffer' });
    const sheet = myData.Sheets[myData.SheetNames[0]];
    let jsonData = xlsx.utils.sheet_to_json(sheet);
    
    console.log('📄 Данные в new-data.xlsx:');
    jsonData.forEach(r => console.log(`   ${r.userNumber} | ${r.userYear} | ${r.userCity}`));
    
    // Проверяем что уже есть в БД
    const checks = jsonData.map(r => 
      c.query(`SELECT count(*)::int AS cnt FROM "Payment" WHERE "userNumber" = $1 AND "userYear" = $2 AND "userCity" = $3`, [r.userNumber, r.userYear, r.userCity])
    );
    
    const results = await Promise.all(checks);
    console.log('\n📊 Проверка существования:');
    jsonData.forEach((r, i) => {
      const exists = results[i].rows[0].cnt > 0;
      console.log(`   ${r.userNumber}: ${exists ? '✅ УЖЕ ЕСТЬ' : '❌ НЕТ'}`);
    });
    
    // Показываем текущие TEST записи
    const testRecords = await c.query(`
      SELECT "userNumber", "userYear", "userCity" 
      FROM "Payment" 
      WHERE "userNumber" LIKE 'TEST%'
    `);
    console.log('\n🔍 TEST записи в БД:');
    console.table(testRecords.rows);
    
  } catch (e) {
    console.error('❌', e.message);
  } finally {
    await c.end();
  }
}

main();
