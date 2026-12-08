const xlsx = require('xlsx');

const f = xlsx.readFile('prisma/new-data-2.xlsx');
const sheetName = f.SheetNames[0];
const sheet = f.Sheets[sheetName];

// Сырые данные
console.log('=== Сырые данные (первые 3 строки) ===');
const raw = xlsx.utils.sheet_to_json(sheet, { header: 1, defval: '' });
console.log('Всего строк:', raw.length);
console.log('');
for (let i = 0; i < Math.min(3, raw.length); i++) {
  console.log(`Строка ${i + 1}:`, raw[i]);
}
console.log('...');
console.log(`Строка ${raw.length}:`, raw[raw.length - 1]);
