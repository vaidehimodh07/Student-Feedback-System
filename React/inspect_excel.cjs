
const XLSX = require('xlsx');
const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '../TEST DATA.xlsx');
console.log('Reading file from:', filePath);

try {
    const workbook = XLSX.readFile(filePath);
    console.log('Sheet Names:', workbook.SheetNames);

    workbook.SheetNames.forEach(sheetName => {
        console.log(`\n--- Sheet: ${sheetName} ---`);
        const sheet = workbook.Sheets[sheetName];
        const data = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });

        // Print header and first 5 rows
        data.slice(0, 10).forEach((row, index) => {
            console.log(`Row ${index}:`, JSON.stringify(row));
        });
    });

} catch (error) {
    console.error('Error reading file:', error);
}
