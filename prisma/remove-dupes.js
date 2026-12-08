#!/usr/bin/env node
require('dotenv').config();

const { neon } = require('@neondatabase/serverless');

const sql = neon(process.env.DATABASE_URL.replace(/"/g, ''));

async function main() {
  console.log('🔍 Поиск дубликатов...\n');

  // Шаг 1: Находим группы дубликатов через GROUP BY
  console.log('  Ищу группы дубликатов...');
  const duplicateKeys = await sql`
    SELECT "userNumber", "userYear", "userCity", "userName", "userLink"
    FROM "Payment"
    GROUP BY "userNumber", "userYear", "userCity", "userName", "userLink"
    HAVING COUNT(*) > 1
  `;

  if (duplicateKeys.length === 0) {
    console.log('✅ Дубликатов не найдено!');
    return;
  }

  console.log(`📊 Найдено ${duplicateKeys.length} групп дубликатов\n`);

  let totalDeleted = 0;
  let processed = 0;

  // Шаг 2: Для каждой группы удаляю дубликаты
  for (const row of duplicateKeys) {
    processed++;
    console.log(`  Обработка ${processed}/${duplicateKeys.length}...`);

    const { userNumber, userYear, userCity, userName, userLink } = row;

    // Получаю все id этой группы
    const ids = await sql`
      SELECT id FROM "Payment"
      WHERE "userNumber" = ${userNumber}
        AND "userYear" = ${userYear}
        AND "userCity" = ${userCity}
        AND "userName" = ${userName}
        AND "userLink" = ${userLink}
      ORDER BY id
    `;

    if (ids.length > 1) {
      const deleteIds = ids.slice(1).map(r => r.id);
      await sql`DELETE FROM "Payment" WHERE id = ANY(${deleteIds})`;
      totalDeleted += deleteIds.length;
      console.log(`    Удалено ${deleteIds.length} дублей`);
    }
  }

  console.log(`\n🎉 Удалено всего: ${totalDeleted} дубликатов`);
  
  // Итоговая проверка
  const finalCount = await sql`SELECT COUNT(*) FROM "Payment"`;
  console.log(`📊 В БД осталось записей: ${finalCount[0].count}`);
}

main().catch(e => {
  console.error('❌ Ошибка:', e.message);
  process.exit(1);
});
