const xlsx = require('xlsx');
const path = require('path');

// Тестовые данные для new-data.xlsx
const newData = [
  {
    userNumber: "TEST-001",
    userYear: "1700",
    userCity: "Москва",
    userName: "Тестовый Иванов",
    userLink: "https://test.ru/1"
  },
  {
    userNumber: "TEST-002",
    userYear: "1701",
    userCity: "Тверь",
    userName: "Тестовый Петров",
    userLink: "https://test.ru/2"
  },
  {
    userNumber: "TEST-003",
    userYear: "1702",
    userCity: "Ярославль",
    userName: "Тестовый Сидоров",
    userLink: "https://test.ru/3"
  },
  // Дубликат — должен пропуститься
  {
    userNumber: "TEST-001",
    userYear: "1700",
    userCity: "Москва",
    userName: "Дубликат Иванов",
    userLink: "https://test.ru/1-dup"
  }
];

const ws = xlsx.utils.json_to_sheet(newData);
const wb = xlsx.utils.book_new();
xlsx.utils.book_append_sheet(wb, ws, 'Sheet1');
xlsx.utils.sheet_to_csv(ws);

const outPath = path.join(__dirname, 'new-data.xlsx');
xlsx.writeFile(wb, outPath);

console.log(`✅ Создан ${outPath} с ${newData.length} записями`);
console.log(`   Из них: ${newData.length - 1} уникальных + 1 дубликат`);
