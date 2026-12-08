const xlsx = require('xlsx');
const fs = require('fs');

// Проверим все файлы
const files = fs.readdirSync('prisma').filter(f => f.endsWith('.xlsx'));
console.log('Файлы в prisma/:', files);
console.log('');

for (const file of files) {
  try {
    const f = xlsx.readFile('prisma/' + file);
    const sheet = xlsx.utils.sheet_to_json(f.Sheets[f.SheetNames[0]]);
    console.log(`\n=== ${file} ===`);
    console.log('Строк:', sheet.length);
    console.log('Колонки:', Object.keys(sheet[0]));
    console.log('Последняя строка:', JSON.stringify(sheet[sheet.length - 1]));
  } catch (e) {
    console.error(`Ошибка чтения ${file}:`, e.message);
  }
}
