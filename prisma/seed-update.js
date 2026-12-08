#!/usr/bin/env node
require('dotenv').config();

const xlsx = require('xlsx');
const path = require('path');
const retry = require('async-retry');

const { neon } = require('@neondatabase/serverless');

const EXCEL_PATH = path.join(__dirname, 'new-data-2.xlsx');
const BATCH_SIZE = 50;

const sql = neon(process.env.DATABASE_URL.replace(/"/g, ''));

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
    const count = await sql`SELECT COUNT(*) FROM "Payment"`;
    console.log(`✅ Подключено! В БД: ${count[0].count} записей\n`);
  } catch (e) {
    console.error('❌ Ошибка подключения:', e.message);
    process.exit(1);
  }

  const t0 = Date.now();
  let ok = 0, fail = 0;

  for (let i = 0; i < data.length; i += BATCH_SIZE) {
    const batch = data.slice(i, Math.min(i + BATCH_SIZE, data.length));

    // Создаём массив запросов для батча
    const queries = batch.map(row =>
      sql`INSERT INTO "Payment" ("userNumber","userYear","userCity","userName","userLink") 
          VALUES (${row.userNumber || null},${row.userYear == null ? null : String(row.userYear)},${row.userCity || null},${row.userName || null},${row.userLink || null})`
    );

    try {
      // retry с async-retry для безопасных повторов
      await retry(async () => {
        await sql.transaction(queries);
      }, {
        retries: 5,
        factor: 2,
        minTimeout: 1000,
        randomize: true,
      });
      ok += batch.length;
    } catch (e) {
      fail += batch.length;
      console.error(`❌ Батч ${i}/${data.length}: ${e.message}`);
    }

    console.log(`📦 ${Math.min(i+BATCH_SIZE, data.length)}/${data.length} ok:${ok} fail:${fail}`);
  }

  const elapsed = Math.round((Date.now() - t0) / 1000);
  console.log(`\n🎉 Готово! ✅ ${ok} ❌ ${fail} ⏱ ${elapsed}с`);
}

main();
