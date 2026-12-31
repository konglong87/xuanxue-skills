'use strict';
const { historySection, normalizeHistory } = require('../history-check');

test('history is a bounded structured user assessment without free text', () => {
  const value = normalizeHistory({ checks: [{ year: 2020, domain: 'career', assessment: 'support' }] });
  expect(value).toEqual({ version: 1, checks: [{ year: 2020, domain: 'career', assessment: 'support' }] });
  expect(historySection(value, ['先找一条反例。']).paragraphs.join('')).toContain('用户标记为支持');
  for (const invalid of [
    { checks: [{ year: 2020, domain: 'career', assessment: 'support', note: 'private' }] },
    { checks: [{ year: 2020, domain: 'private', assessment: 'support' }] },
    { checks: [{ year: 2020, domain: 'career', assessment: 'forecast' }] },
    { checks: [{ year: 2020, domain: 'career', assessment: 'support' }, { year: 2020, domain: 'career', assessment: 'counter' }] },
  ]) expect(() => normalizeHistory(invalid)).toThrow();
});
