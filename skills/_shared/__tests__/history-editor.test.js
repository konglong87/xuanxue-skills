'use strict';
const vm = require('node:vm');
const { createJournal, editorSource } = require('../history-editor');
const { RULES, normalizeHistory, validateHistory } = require('../history-check');
const { isPlainObject } = require('../lib/objects');
const row = { year: 2020, domain: 'career', assessment: 'mixed' };
const create = (rows = []) => createJournal(rows, RULES, validateHistory, isPlainObject);

test('export round trips through CLI, updates by year/domain and never mutates the input', () => {
  const journal = create([row]);
  journal.update({ ...row, domain: 'study' });
  journal.update({ ...row, assessment: 'counter' });
  journal.rows()[0].year = 1987;
  expect(row.assessment).toBe('mixed');
  const text = journal.serialize();
  expect(normalizeHistory(JSON.parse(text))).toEqual({ version: RULES.version, checks: [
    { ...row, domain: 'study' }, { ...row, assessment: 'counter' },
  ] });
  journal.update(row, true);
  expect(journal.rows()).toEqual([{ ...row, domain: 'study' }]);
  journal.restore(text);
  expect(journal.serialize()).toBe(text);
});

test('only new keys are rejected at the limit', () => {
  const journal = create(Array.from({ length: RULES.max }, (_, i) => ({ ...row, year: row.year + i })));
  expect(() => journal.update({ ...row, domain: 'other' })).toThrow(/最多/);
  journal.update({ ...row, assessment: 'unknown' });
  expect(journal.rows()).toHaveLength(RULES.max);
  expect(journal.rows().at(-1).assessment).toBe('unknown');
});

test('malformed, duplicate, private and unsupported data cannot partially replace the journal', () => {
  const journal = create([row]);
  for (const invalid of ['{', { checks: [], note: 'private' }, { version: 2, checks: [] },
    { checks: [row, row] }, { checks: [{ ...row, note: 'private' }] },
    { checks: [{ ...row, assessment: 'constructor' }] }, { checks: [{ ...row, domain: '__proto__' }] },
    { checks: [{ ...row, year: 2001.5 }] }]) {
    expect(() => journal.restore(typeof invalid === 'string' ? invalid : JSON.stringify(invalid))).toThrow();
    expect(journal.rows()).toEqual([row]);
  }
});

test('offline source binds in a fresh realm without module dependencies or persistent storage', () => {
  const source = editorSource();
  expect(source).not.toMatch(/localStorage|sessionStorage|fetch\(|require\(/);
  const context = { document: { getElementById: () => ({ add() {} }) }, Option: class {} };
  expect(typeof vm.runInNewContext(`(${source})([${JSON.stringify(row)}], () => {})`, context)).toBe('function');
});
