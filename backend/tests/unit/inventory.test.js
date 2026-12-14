const { canSell } = require('../../src/inventory');

describe('canSell', () => {
  test('allows sale when stock covers quantity', () => {
    expect(canSell(10, 3)).toBe(true);
  });
  test('rejects sale when stock is insufficient', () => {
    expect(canSell(2, 3)).toBe(false);
  });
  test('rejects zero, negative and non-integer quantities', () => {
    expect(canSell(10, 0)).toBe(false);
    expect(canSell(10, -1)).toBe(false);
    expect(canSell(10, 1.5)).toBe(false);
  });
});
