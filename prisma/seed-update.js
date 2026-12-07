#!/usr/bin/env node
/**
 * prisma/seed-update.js — добавляет новые записи из отдельного Excel-файла.
 *
 * Читает new-data.xlsx и вставляет только новые строки.
 * Существующие записи (по userNumber+userYear+userCity) пропускаются.
 *
 * Запуск: node prisma/seed-update.js
 */
require('dotenv').config();

const { Client } = require('pg');
const xlsx = require('xlsx');
const path = require('path');

const BATCH_SIZE = parseInt(process.env.SEED_BATCH_SIZE || '50', 10);
const MAX_ATTEMPTS = 10;
const BASE_BACKOFF_MS = 2000;
const EXCEL_PATH = path.join(__dirname, 'new-data.xlsx');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------------------------------------------------------------------------
// Соединение
// ---------------------------------------------------------------------------
function getConnectionString() {
  const raw = process.env.DIRECT_URL || process.env.DATABASE_URL;
  if (!raw) throw new Error('DIRECT_URL (или DATABASE_URL) не задан в .env');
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
      console.warn(`⚠️  Попытка ${attempt}/${MAX_ATTEMPTS}: ${e.message}`);
      if (attempt < MAX_ATTEMPTS) await sleep(BASE_BACKOFF_MS * attempt);
    } finally {
      await client.end().catch(() => {});
    }
  }
  throw lastError;
}

// ---------------------------------------------------------------------------
// Работа с БД
// ---------------------------------------------------------------------------
async function getDbState() {
  const r = await query('SELECT count(*)::int AS count FROM "Payment"');
  return { count: r.rows[0].count };
}

async function insertChunk(chunk) {
  const numbers = chunk.map((r) => r.userNumber ?? null);
  const years = chunk.map((r) => r.userYear ?? null);
  const cities = chunk.map((r) => r.userCity ?? null);
  const names = chunk.map((r) => r.userName ?? null);
  const links = chunk.map((r) => r.userLink ?? null);

  const sql = `
    INSERT INTO "Payment" ("userNumber","userYear","userCity","userName","userLink")
    SELECT * FROM unnest($1::text[], $2::text[], $3::text[], $4::text[], $5::text[])
    ON CONFLICT ("userNumber", "userYear", "userCity") DO NOTHING`;
  
  await query(sql, [numbers, years, cities, names, links]);
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
async function main() {
  // Проверяем наличие файла
  try {
    await require('fs').promises.access(EXCEL_PATH);
  } catch {
    console.error(`❌ Файл не найден: ${EXCEL_PATH}`);
    console.log('Создайте new-data.xlsx с колонками: userNumber, userYear, userCity, userName, userLink');
    process.exit(1);
  }

  console.log('📖 Чтение new-data.xlsx...');
  const fileBuffer = require('fs').readFileSync(EXCEL_PATH);
  const myData = xlsx.read(fileBuffer, { type: 'buffer' });
  const sheet = myData.Sheets[myData.SheetNames[0]];
  let jsonData = xlsx.utils.sheet_to_json(sheet);

  // Нормализуем userYear
  jsonData.forEach((item) => {
    item.userYear = item.userYear == null ? null : String(item.userYear);
  });

  const total = jsonData.length;
  console.log(`📄 Найдено ${total} записей в файле`);

  // Подключаемся к БД
  await query('SELECT 1');
  console.log('🔌 Подключено к базе');

  const { count } = await getDbState();
  console.log(`🗄️  В БД: ${count} записей`);

  // Вставляем батчами
  const startedAt = Date.now();
  let inserted = 0;
  let skipped = 0;

  for (let i = 0; i < total; i += BATCH_SIZE) {
    const chunk = jsonData.slice(i, i + BATCH_SIZE);
    
    try {
      await insertChunk(chunk);
      inserted += chunk.length;
    } catch (e) {
      console.error(`❌ Ошибка на батче ${i}: ${e.message}`);
    }

    if ((i / BATCH_SIZE) % 100 === 0 || i + BATCH_SIZE >= total) {
      const elapsed = Math.round((Date.now() - startedAt) / 1000);
      console.log(`📦 ${Math.min(i + BATCH_SIZE, total)}/${total} вставлено (прошло ${elapsed}s)`);
    }
  }

  // Итоговая проверка
  const final = await getDbState();
  const added = final.count - count;
  
  console.log(`\n📊 Итоги:`);
  console.log(`   Вставлено новых: ${added}`);
  console.log(`   Пропущено (уже есть): ${total - added}`);
  console.log(`   В БД всего: ${final.count}`);

  const elapsed = Math.round((Date.now() - startedAt) / 1000);
  console.log(`\n🎉 Seed-update завершён за ${Math.floor(elapsed / 60)}м ${elapsed % 60}с`);
}

main()
  .catch((e) => { console.error('❌ Ошибка:', e.message); process.exitCode = 1; });
