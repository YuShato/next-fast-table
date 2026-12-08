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
    
    // Проверяем структуру
    const cols = await c.query(`
      SELECT column_name, data_type, column_default
      FROM information_schema.columns
      WHERE table_name = 'payment'
    `);
    console.log('📋 Структура таблицы:');
    console.table(cols.rows);
    
    // Проверяем все sequence
    const seqs = await c.query(`
      SELECT sequence_name FROM information_schema.sequences
      WHERE sequence_schema = 'public'
    `);
    console.log('\n📋 Sequence:');
    console.table(seqs.rows);
    
    // Создаём sequence если нет
    const hasSeq = seqs.rows.find(s => s.sequence_name.includes('payment'));
    if (!hasSeq) {
      console.log('\n🔧 Создаём sequence...');
      await c.query(`
        CREATE SEQUENCE payment_id_seq
        START WITH (SELECT COALESCE(MAX(id), 1) FROM "Payment") + 1
      `);
      console.log('✅ Sequence создана');
      
      await c.query(`ALTER TABLE "Payment" ALTER COLUMN id SET DEFAULT nextval('payment_id_seq')`);
      console.log('✅ Default установлен');
    }
    
    // Тестируем вставку
    await c.query(`
      INSERT INTO "Payment" ("userNumber","userYear","userCity","userName","userLink")
      VALUES ('TEST-FINAL', '2025', 'Москва', 'Final', 'https://test.ru')
    `);
    console.log('\n✅ Вставка успешна');
    
    const r = await c.query('SELECT count(*)::int AS count FROM "Payment"');
    console.log(`📊 Итого: ${r.rows[0].count} записей`);
    
  } catch (e) {
    console.error('❌', e.message);
  } finally {
    await c.end();
  }
}

main();
