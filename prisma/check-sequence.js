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
    
    // Проверяем max id
    const maxId = await c.query('SELECT COALESCE(MAX(id), 0)::int AS max_id FROM "Payment"');
    console.log(`Max ID: ${maxId.rows[0].max_id}`);
    
    // Проверяем sequence
    const seq = await c.query("SELECT last_value FROM \"Payment_id_seq\"");
    console.log(`Sequence: ${seq.rows[0].last_value}`);
    
    // Пробуем вставить одну запись
    console.log('\n🧪 Тест вставки...');
    try {
      await c.query(`
        INSERT INTO "Payment" ("userNumber","userYear","userCity","userName","userLink")
        VALUES ('TEST-DEBUG', '9999', 'Тест', 'Debug', 'https://test.ru')
      `);
      console.log('✅ Вставка успешна');
      
      const r = await c.query('SELECT count(*)::int FROM "Payment" WHERE "userNumber" = \'TEST-DEBUG\'');
      console.log(`📊 Вставлено: ${r.rows[0].count}`);
      
    } catch (e) {
      console.error('❌ Ошибка вставки:', e.message);
    }
    
    // Проверяем max id после
    const maxId2 = await c.query('SELECT COALESCE(MAX(id), 0)::int AS max_id FROM "Payment"');
    console.log(`Max ID после: ${maxId2.rows[0].max_id}`);
    
  } catch (e) {
    console.error('❌', e.message);
  } finally {
    await c.end();
  }
}

main();
