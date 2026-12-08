#!/usr/bin/env node
require('dotenv').config();

const xlsx = require('xlsx');
const path = require('path');
const retry = require('async-retry');
const { Pool } = require('pg');

const EXCEL_PATH = path.join(__dirname, 'new-data-2.xlsx');
const BATCH_SIZE = 50;

// Пулированный адрес + маленький пул + таймауты
const dbUrl = process.env.DATABASE_URL.replace(/"/g, '');
const pool = new Pool({
  connectionString: dbUrl,
  max: 1,
  connectionTimeoutMillis: 10000,
  idleTimeoutMillis: 30000,
  statement_timeout: 60000,
});

pool.on('error', (err) => {
  console.error('⚠️  Pool error:', err.message);
});

async function query(text, params) {
  return retry(
    async () => pool.query(text, params),
    { retries: 5, factor: 2, minTimeout: 1000, randomize: true }
  );
}

async function main() {
  try { require('fs').accessSync(EXCEL_PATH); }
  catch { console.error('❌ Файл не найден:', EXCEL_PATH); process.exit(1); }

  console.log('📖 Чтение new-data-2.xlsx...');
  const buf = require('fs').readFileSync(EXCEL_PATH);
  const wb = xlsx.read(buf, { type: 'buffer' });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  let data = xlsx.utils.sheet_to_json(sheet);
  console.log(`📄 ${data.length} записей\n`);

  // Тестовое подключение
  try {
    console.log('🔌 Тестовое подключение...');
    const count = await query('SELECT COUNT(*) FROM "Payment"');
    console.log(`✅ Подключено! В БД: ${count.rows[0].count} записей\n`);
  } catch (e) {
    console.error('❌ Ошибка подключения:', e.message);
    await pool.end();
    process.exit(1);
  }

  // Чиним sequence перед вставкой
  console.log('🔧 Проверка и исправление sequence...');
  const maxId = await query('SELECT COALESCE(MAX(id), 0) as max_id FROM "Payment"');
  console.log(`📊 Максимальный id: ${maxId.rows[0].max_id}`);
  await query('SELECT setval(\'payment_id_seq\', $1)', [maxId.rows[0].max_id + 1]);
  console.log(`✅ Sequence установлена на: ${maxId.rows[0].max_id + 1}\n`);

  // Загрузка прогресса из БД
  const progress = await query('SELECT batch_index FROM "SeedState" WHERE key = $1', ['update_progress']);
  let skipBatches = 0;
  if (progress.rows.length > 0 && progress.rows[0].batch_index > 0) {
    skipBatches = progress.rows[0].batch_index;
    console.log(`⏭ Пропуск уже обработанных: ${skipBatches} батчей\n`);
  }

  const t0 = Date.now();
  let ok = 0, fail = 0;

  for (let batchIdx = 0; batchIdx * BATCH_SIZE < data.length; batchIdx++) {
    const i = batchIdx * BATCH_SIZE;

    // Пропускаем уже обработанные батчи
    if (batchIdx < skipBatches) {
      console.log(`⏭ Пропуск батча ${i}/${data.length}`);
      continue;
    }

    const isLast = (i + BATCH_SIZE) > data.length;
    const batchSize = isLast ? (data.length - i) : BATCH_SIZE;
    const batch = data.slice(i, i + batchSize);

    // Генерация ID для этого батча
    const idsRes = await query('SELECT nextval(\'payment_id_seq\') FROM generate_series(1, $1)', [batchSize]);
    const batchIds = idsRes.rows.map(r => r.nextval);

    // Один INSERT на батч
    const values = batch.map((row, idx) => {
      const escape = (val) => {
        if (val == null) return 'NULL';
        return `'${String(val).replace(/'/g, "''")}'`;
      };
      return `(${batchIds[idx]},${escape(row.userNumber)},${escape(row.userYear)},${escape(row.userCity)},${escape(row.userName)},${escape(row.userLink)})`;
    });
    const queryStr = `INSERT INTO "Payment" (id,"userNumber","userYear","userCity","userName","userLink") VALUES ${values.join(',')} ON CONFLICT (id) DO NOTHING`;

    try {
      const res = await query(queryStr);
      const inserted = res.rowCount ?? 0;
      if (inserted < batch.length) {
        fail += (batch.length - inserted);
        console.error(`⚠️  Батч ${i}/${data.length}: вставлено ${inserted}/${batch.length}`);
      }
      ok += inserted;
    } catch (e) {
      fail += batch.length;
      console.error(`❌ Батч ${i}/${data.length}: ${e.message}`);
      // НЕ сохраняем прогресс при ошибке — повторим этот батч
      console.log(`📦 ${i}/${data.length} ok:${ok} fail:${fail} (повтор)`);
      continue;
    }

    // Сохраняем прогресс — индекс следующего батча (только после успешной вставки)
    const processed = Math.min(i + BATCH_SIZE, data.length);
    await query(
      'INSERT INTO "SeedState" (key, batch_index, loaded, total, done) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (key) DO UPDATE SET batch_index = $2, loaded = $3, total = $4, done = $5',
      ['update_progress', batchIdx + 1, processed, data.length, batchIdx + 1 >= Math.ceil(data.length / BATCH_SIZE)]
    );

    console.log(`📦 ${processed}/${data.length} ok:${ok} fail:${fail}`);
  }

  const elapsed = Math.round((Date.now() - t0) / 1000);
  console.log(`\n🎉 Готово! ✅ ${ok} ❌ ${fail} ⏱ ${elapsed}с`);

  await pool.end();
}

main();
