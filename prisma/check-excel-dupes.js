const xlsx = require('xlsx');
const path = require('path');

const EXCEL_PATH = path.join(__dirname, 'new-data-2.xlsx');

const buf = require('fs').readFileSync(EXCEL_PATH);
const wb = xlsx.read(buf, { type: 'buffer' });
const sheet = wb.Sheets[wb.SheetNames[0]];
const data = xlsx.utils.sheet_to_json(sheet);

console.log(`📄 Всего строк: ${data.length}\n`);

// Группирую по всем 5 полям
const groups = new Map();
for (let i = 0; i < data.length; i++) {
  const row = data[i];
  const key = `${row.userNumber}|${row.userYear}|${row.userCity}|${row.userName}|${row.userLink}`;
  if (!groups.has(key)) {
    groups.set(key, []);
  }
  groups.get(key).push(i + 1); // номер строки (1-based)
}

let dupes = 0;
let totalDupes = 0;

for (const [key, rows] of groups) {
  if (rows.length > 1) {
    dupes++;
    totalDupes += rows.length - 1;
    console.log(`Дубль #${dupes}: ${rows.length} раз(а) — строки: ${rows.join(', ')}`);
    console.log(`  Значение: ${key}`);
  }
}

console.log(`\n📊 Найдено ${dupes} групп дубликатов`);
console.log(`📊 Всего лишних строк: ${totalDupes}`);
