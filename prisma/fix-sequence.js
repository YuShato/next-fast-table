#!/usr/bin/env node
require('dotenv').config();

const { neon } = require('@neondatabase/serverless');

const sql = neon(process.env.DATABASE_URL.replace(/"/g, ''));

async function main() {
  console.log('🔧 Создание и исправление sequence...\n');

  // Получаем максимальный id
  const maxId = await sql`SELECT COALESCE(MAX(id), 0) as max_id FROM "Payment"`;
  console.log(`📊 Максимальный id в БД: ${maxId[0].max_id}`);

  // Создаём sequence если не существует
  await sql`CREATE SEQUENCE IF NOT EXISTS "Payment_id_seq" OWNED BY "Payment".id`;
  console.log('✅ Sequence создана');

  // Устанавливаем значение
  const newValue = maxId[0].max_id + 1;
  await sql`SELECT setval('Payment_id_seq', ${newValue})`;
  console.log(`✅ Sequence установлена на: ${newValue}\n`);
}

main().catch(e => {
  console.error('❌ Ошибка:', e.message);
  process.exit(1);
});
