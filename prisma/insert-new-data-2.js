#!/usr/bin/env node
/**
 * prisma/insert-new-data-2.js — загружает new-data-2.xlsx без проверок.
 *
 * Колонки в файле идут в порядке:
 *   [0] userYear
 *   [1] userNumber
 *   [2] userCity
 *   [3] userName
 *   [4] userLink
 *
 * Запуск: node prisma/insert-new-data-2.js
 */
require('dotenv').config();

const { Client } = require('pg');
const xlsx = require('xlsx');
const path = require('path');

const EXCEL_PATH = path.join(__dirname, 'new-data-2.xlsx');
const BATCH_SIZE = 100;
const MAX_ATTEMPTS = 10;
const BASE_BACKOFF_MS = 2000;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------------------------------------------------------------------------
// Соединение
// ---------------------------------------------------------------------------
function getConnectionString() {
  const raw = process.env.DIRECT_URL || process.env.DATABASE_URL;
  if (!raw) throw new Error('DIRECT_URL не задан');
  return raw;
}

function cleanUrl(url) {
  try {
    const u = new URL(url);
    u.searchParams.delete('channel_binding');
    u.searchParams.set('sslmode', 'verify-full');
    return u.toString();
  } catch {
    return url;
  }
}

function createClient() {
  const c = new Client({
    connectionString: cleanUrl(getConnectionString()),
    connectionTimeoutMillis: 20000,
    query_timeout: 120000,
    keepalive: true,
    keepalivesIdle: 10000,
    keepalivesInterval: 10000,
  });
  c.on('error', () => {});
  return c;
}

async function query(text, params) {
  let lastError;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const client = createClient();
    try {
      await client.connect();
      return await client.query(text, params);
    } catch (e) {
      lastError = e;
      const permanent =
        typeof e.code === 'string' && /^(23|22|42|26|0A|40)[0-9A-Z]{3}$/.test(e.code);
      if (permanent) throw e;
      console.warn(`\u26a0\ufe0f  Попытка ${attempt}/${MAX_ATTEMPTS}: ${e.message}`);
      if (attempt < MAX_ATTEMPTS) await sleep(BASE_BACKOFF_MS * attempt);
    } finally {
      await client.end().catch(() => {});
    }
  }
  throw lastError;
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
async function main() {
  // Проверяем наличие файла
  try {
    await require('fs').promises.access(EXCEL_PATH);
  } catch {
    console.error(`\u274c Файл не найден: ${EXCEL_PATH}`);
    process.exit(1);
  }

  console.log('\ud83d\udce5 Чтение new-data-2.xlsx...');
  const fileBuffer = require('fs').readFileSync(EXCEL_PATH);
  const myData = xlsx.read(fileBuffer, { type: 'buffer' });
  const sheet = myData.Sheets[myData.SheetNames[0]];

  // Читаем с заголовками
  const jsonData = xlsx.utils.sheet_to_json(sheet);
  console.log(`\ud83d\udcc4 Найдено ${jsonData.length} строк`);
  console.log('Колонки:', Object.keys(jsonData[0] || {}));

  // Подключаемся к БД
  await query('SELECT 1');
  console.log('\ud83d\udd0c Подключено к базе');

  // Вставляем все данные батчами — БЕЗ ПРОВЕРОК
  const startedAt = Date.now();
  let inserted = 0;
  let failed = 0;

  for (let i = 0; i < jsonData.length; i += BATCH_SIZE) {
    const chunk = jsonData.slice(i, i + BATCH_SIZE);

    const numbers = chunk.map((r) => r.userNumber);
    const years = chunk.map((r) => r.userYear);
    const cities = chunk.map((r) => r.userCity);
    const names = chunk.map((r) => r.userName);
    const links = chunk.map((r) => r.userLink);

    const sql = `
      INSERT INTO "Payment" ("userNumber","userYear","userCity","userName","userLink")
      SELECT * FROM unnest($1::text[], $2::text[], $3::text[], $4::text[], $5::text[])
      ON CONFLICT ("userNumber", "userYear", "userCity") DO NOTHING`;

    try {
      await query(sql, [numbers, years, cities, names, links]);
      inserted += chunk.length;
    } catch (e) {
      failed += chunk.length;
      console.error(`\u274c Ошибка на батче ${i}: ${e.message}`);
    }

    if ((i / BATCH_SIZE) % 10 === 0 || i + BATCH_SIZE >= jsonData.length) {
      const elapsed = Math.round((Date.now() - startedAt) / 1000);
      console.log(`\ud83d\udce6 ${Math.min(i + BATCH_SIZE, jsonData.length)}/${jsonData.length} (вставлено: ${inserted}, ошибок: ${failed}, прошло ${elapsed}s)`);
    }
  }

  const elapsed = Math.round((Date.now() - startedAt) / 1000);
  console.log(`\n\ud83c\udf89 Готово: вставлено ${inserted}, ошибок ${failed} за ${elapsed}s`);
}

main()
  .catch((e) => { console.error('\u274c Ошибка:', e.message); process.exitCode = 1; });
