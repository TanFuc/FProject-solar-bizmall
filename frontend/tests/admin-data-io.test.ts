import assert from 'node:assert/strict';
import { generateVietnameseSlug, parseCsvText, parseImportFileText } from '../src/lib/admin/data-io';

console.log('--- STARTING BM SOLAR ADMIN BULK & FILE IMPORT PARSER TESTS ---');

// Test 1: UTF-8 BOM + Vietnamese Unicode + quoted commas + escaped quotes
const csvSample =
  '\uFEFFsku,name,brandName,summary\r\n' +
  'AIKO-650,"Tấm Pin AIKO ""Stellar"", 650Wp",AIKO Solar,"Hiệu suất 24,2%, bảo hành 30 năm"\r\n' +
  'DEYE-5K,"Biến Tần Hybrid Deye 5kW\n1 Pha",Deye,"Hỗ trợ pin lưu trữ LiFePO4"\r\n\r\n';

const csvParsed = parseCsvText(csvSample);
assert.deepEqual(csvParsed.headers, ['sku', 'name', 'brandName', 'summary']);
assert.equal(csvParsed.rows.length, 2);
assert.equal(csvParsed.rows[0]?.sku, 'AIKO-650');
assert.equal(csvParsed.rows[0]?.name, 'Tấm Pin AIKO "Stellar", 650Wp');
assert.equal(csvParsed.rows[0]?.summary, 'Hiệu suất 24,2%, bảo hành 30 năm');
assert.equal(csvParsed.rows[1]?.name, 'Biến Tần Hybrid Deye 5kW\n1 Pha');
console.log('  ✓ Test 1: CSV parser (BOM, Vietnamese, quoted commas, escaped quotes, multiline) passed');

// Test 2: parseImportFileText for JSON envelope { items: [...] }
const jsonEnvelope = JSON.stringify({
  items: [
    { slug: 'sma-solar', name: 'SMA Solar', isEuropean: true, specs: { origin: 'DE' } },
    { slug: 'fronius', name: 'Fronius', isEuropean: true },
  ],
});
const jsonPreview = parseImportFileText('brands-template.json', jsonEnvelope);
assert.equal(jsonPreview.format, 'json');
assert.equal(jsonPreview.rows.length, 2);
assert.equal(jsonPreview.rows[0]?.name, 'SMA Solar');
assert.equal(jsonPreview.rows[0]?.isEuropean, 'true');
assert.equal(jsonPreview.rows[0]?.specs, '{"origin":"DE"}');
console.log('  ✓ Test 2: JSON envelope import preview parser passed');

// Test 3: parseImportFileText for direct JSON array
const arrPreview = parseImportFileText('leads.json', '[{"name":"Nguyễn Văn A","phone":"0901234567"}]');
assert.equal(arrPreview.format, 'json');
assert.equal(arrPreview.rows.length, 1);
assert.equal(arrPreview.rows[0]?.phone, '0901234567');
console.log('  ✓ Test 3: Direct JSON array import preview parser passed');

// Test 4: Validation errors on empty or malformed files
assert.throws(() => parseImportFileText('empty.csv', '   '), /File trống/);
assert.throws(() => parseImportFileText('header-only.csv', 'sku,name\n'), /ít nhất 1 dòng/);
assert.throws(() => parseImportFileText('bad.json', '{not valid json'), /JSON không hợp lệ/);
console.log('  ✓ Test 4: Validation error guards passed');

// Test 5: Vietnamese auto-slug generation
assert.equal(generateVietnameseSlug('Tấm Pin AIKO N-Type ABC 650Wp'), 'tam-pin-aiko-n-type-abc-650wp');
assert.equal(generateVietnameseSlug('Biến Tần Điện Mặt Trời Đà Nẵng 10kW'), 'bien-tan-dien-mat-troi-da-nang-10kw');
console.log('  ✓ Test 5: Vietnamese auto-slug generator passed');

console.log('--- ALL ADMIN DATA IMPORT PARSER TESTS PASSED (5/5) ---');
