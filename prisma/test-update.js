const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const testUrl = (process.env.DIRECT_URL || process.env.DATABASE_URL).replace('/verceldb', '/seed_test');

const { Client } = require('pg');
const xlsx = require('xlsx');
const fs = require('fs');

const BATCH_SIZE = 50;
const EXCEL_PATH = path.join(__dirname, 'new-data.xlsx');

function cleanUrl(url) {
  try {
    const u = new URL(url);
    u.searchParams.delete('channel_binding');
    return u.toString();
  } catch { return url; }
}

async function main() {
  console.log('🧪 Тест на seed_test\n');
  
  const c = new Client({
    connectionString: cleanUrl(testUrl),
    connectionTimeoutMillis: 20000,
    query_timeout: 120000,
  });
  c.on('error', () => {});
  
  try {
    await c.connect();
    
    // Проверяем текущее состояние
    const r1 = await c.query('SELECT count(*)::int AS count FROM "Payment"');
    console.log(`📊 До: ${r1.rows[0].count} записей\n`);
    
    // Читаем Excel
    const fileBuffer = fs.readFileSync(EXCEL_PATH);
    const myData = xlsx.read(fileBuffer, { type: 'buffer' });
    const sheet = myData.Sheets[myData.SheetNames[0]];
    let jsonData = xlsx.utils.sheet_to_json(sheet);
    
    jsonData.forEach((item) => {
      item.userYear = item.userYear == null ? null : String(item.userYear);
    });
    
    console.log(`📄 В файле: ${jsonData.length} записей\n`);
    
    // Вставляем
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
    
    // Проверяем результат
    const r2 = await c.query('SELECT count(*)::int AS count FROM "Payment"');
    const added = r2.rows[0].count - r1.rows[0].count;
    const skipped = jsonData.length - added;
    
    console.log(`\n📊 После:`);
    console.log(`   В БД: ${r2.rows[0].count} записей`);
    console.log(`   Вставлено новых: ${added}`);
    console.log(`   Пропущено (дубликаты): ${skipped}`);
    
    // Проверяем что дубликат не вставился
    const dupes = await c.query(`
      SELECT "userNumber", COUNT(*) as cnt 
      FROM "Payment" 
      WHERE "userNumber" = 'TEST-001'
      GROUP BY "userNumber"
    `);
    console.log(`\n🔍 Проверка дубликата TEST-001:`);
    console.log(`   Записей: ${dupes.rows[0]?.cnt || 0} (должно быть 1)`);
    
  } catch (e) {
    console.error('❌ Ошибка:', e.message);
  } finally {
    await c.end();
  }
}

main();
