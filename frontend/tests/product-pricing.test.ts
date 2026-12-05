import assert from 'assert';
import {
  computeDiscountPercent,
  formatVnd,
  parsePriceInput,
  resolveProductPricing,
  safeExternalConsultUrl,
  validateConsultUrl,
  validateProductPricing,
} from '../src/lib/utils/product-pricing';

console.log('--- STARTING BM SOLAR PRODUCT PRICING TESTS ---');

// 1. VND formatting & parsing
assert.strictEqual(formatVnd(12500000), '12.500.000đ');
assert.strictEqual(parsePriceInput('12.500.000đ'), 12500000);
assert.strictEqual(parsePriceInput('18,000,000 VND'), 18000000);
assert.strictEqual(parsePriceInput(''), undefined);
assert.strictEqual(parsePriceInput('0'), undefined);
console.log('  ✓ Test 1: VND formatting & input parser passed');

// 2. Price range low - high (no discount)
const rangeOnly = resolveProductPricing({ priceMin: 12000000, priceMax: 18000000 });
assert.strictEqual(rangeOnly.hasRange, true);
assert.strictEqual(rangeOnly.primaryText, '12.000.000đ - 18.000.000đ');
assert.strictEqual(rangeOnly.discountPercent, 0);
assert.strictEqual(rangeOnly.originalText, undefined);
assert.strictEqual(rangeOnly.isContactPrice, false);
console.log('  ✓ Test 2: Min - Max range display passed');

// 3. Original + Sale price (auto discount %)
const saleAndOrig = resolveProductPricing({ originalPrice: 20000000, salePrice: 15000000 });
assert.strictEqual(saleAndOrig.primaryText, '15.000.000đ');
assert.strictEqual(saleAndOrig.originalText, '20.000.000đ');
assert.strictEqual(saleAndOrig.discountPercent, 25);
console.log('  ✓ Test 3: Original + Sale auto discount % passed');

// 4. Full range + Original + Sale price
const fullAll = resolveProductPricing({
  priceMin: 12000000,
  priceMax: 18000000,
  originalPrice: 20000000,
  salePrice: 15000000,
});
assert.strictEqual(fullAll.primaryText, '12.000.000đ - 18.000.000đ');
assert.strictEqual(fullAll.saleHighlightText, '15.000.000đ');
assert.strictEqual(fullAll.originalText, '20.000.000đ');
assert.strictEqual(fullAll.discountPercent, 25);
console.log('  ✓ Test 4: Full range + original + sale display passed');

// 5. Range + Original without separate Sale price (auto % from priceMin)
const rangeWithOrig = resolveProductPricing({
  priceMin: 12000000,
  priceMax: 18000000,
  originalPrice: 20000000,
});
assert.strictEqual(rangeWithOrig.primaryText, '12.000.000đ - 18.000.000đ');
assert.strictEqual(rangeWithOrig.originalText, '20.000.000đ');
assert.strictEqual(rangeWithOrig.discountPercent, 40);
assert.strictEqual(computeDiscountPercent({ priceMin: 12000000, originalPrice: 20000000 }), 40);
console.log('  ✓ Test 5: Range + original auto % calculation passed');

// 6. Contact fallback & validation guards
const emptyPricing = resolveProductPricing({});
assert.strictEqual(emptyPricing.isContactPrice, true);
assert.ok(validateProductPricing({ priceMin: 20000000, priceMax: 10000000 }) !== null);
assert.ok(validateProductPricing({ originalPrice: 15000000, salePrice: 18000000 }) !== null);
assert.strictEqual(
  validateProductPricing({ priceMin: 10000000, priceMax: 15000000, originalPrice: 20000000, salePrice: 14000000 }),
  null
);
console.log('  ✓ Test 6: Contact fallback & validation guards passed');

// 7. External consultation URL sanitization & validation
assert.strictEqual(safeExternalConsultUrl('https://zalo.me/0901234567'), 'https://zalo.me/0901234567');
assert.strictEqual(safeExternalConsultUrl('http://partner.example.com/quote?sku=1'), 'http://partner.example.com/quote?sku=1');
assert.strictEqual(safeExternalConsultUrl('javascript:alert(1)'), undefined);
assert.strictEqual(safeExternalConsultUrl('data:text/html,hi'), undefined);
assert.strictEqual(safeExternalConsultUrl(''), undefined);
assert.strictEqual(safeExternalConsultUrl(null), undefined);
assert.strictEqual(validateConsultUrl(''), null);
assert.strictEqual(validateConsultUrl('https://zalo.me/0901234567'), null);
assert.ok(validateConsultUrl('zalo.me/0901234567') !== null);
assert.ok(validateConsultUrl('javascript:void(0)') !== null);
console.log('  ✓ Test 7: External consultation URL sanitization & validation passed');

console.log('--- ALL PRODUCT PRICING & CONSULT LINK TESTS PASSED (7/7) ---');
