const xlsx = require('xlsx');
const f = xlsx.readFile('prisma/new-data-2.xlsx');
const sheet = xlsx.utils.sheet_to_json(f.Sheets[f.SheetNames[0]]);
console.log('Всего строк:', sheet.length);
console.log('Первая:', JSON.stringify(sheet[0]));
console.log('Последняя:', JSON.stringify(sheet[sheet.length - 1]));
console.log('Колонки:', Object.keys(sheet[0]));
