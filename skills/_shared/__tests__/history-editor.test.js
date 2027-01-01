'use strict';
const vm = require('node:vm');
const { createJournal, editorHTML, editorSource } = require('../history-editor');
const { RULES, normalizeHistory, validateHistory } = require('../history-check');
const { isPlainObject } = require('../lib/objects');
const row = { year: 2020, domain: 'career', assessment: 'mixed' };
const create = (rows = []) => createJournal(rows, RULES, validateHistory, isPlainObject);
const json = checks => JSON.stringify({ version: 1, checks });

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

test('comparison goes from the old JSON to the current marks, independent of order and restore', () => {
  const same = { ...row, year: 2019, assessment: 'unknown' };
  const journal = create([{ ...row, domain: 'study' }, same, row]);
  const original = journal.serialize();
  const old = [{ ...row, assessment: 'counter' }, { ...row, year: 2018 }, same];
  const diff = journal.compare(json(old));
  expect(diff).toEqual({
    added: [{ year: 2020, domain: 'study', before: null, after: 'mixed' }],
    changed: [{ year: 2020, domain: 'career', before: 'counter', after: 'mixed' }],
    removed: [{ year: 2018, domain: 'career', before: 'mixed', after: null }],
    unchanged: [{ year: 2019, domain: 'career', before: 'unknown', after: 'unknown' }],
  });
  expect(journal.compare(json(old.reverse()))).toEqual(diff);
  diff.changed[0].after = 'support';
  expect(journal.serialize()).toBe(original);
  expect(journal.compare(original).unchanged.map(r => [r.year, r.domain])).toEqual([
    [2019, 'career'], [2020, 'career'], [2020, 'study'],
  ]);
});

test('empty versions and two disjoint full versions do not truncate the comparison', () => {
  const full = Array.from({ length: RULES.max }, (_, i) => ({ ...row, year: row.year + i }));
  expect(create().compare(json([]))).toEqual({ added: [], changed: [], removed: [], unchanged: [] });
  expect(create().compare(json(full)).removed).toHaveLength(RULES.max);
  const journal = create(full);
  expect(journal.compare(json([])).added).toHaveLength(RULES.max);
  const diff = journal.compare(json(full.map(r => ({ ...r, domain: 'other' }))));
  expect(diff.added).toHaveLength(RULES.max);
  expect(diff.removed).toHaveLength(RULES.max);
});

test('comparison and replacement both reject malformed, duplicate, private and unsupported data', () => {
  const journal = create([row]);
  for (const invalid of ['', '{', null, { checks: [row, null] }, { checks: Array(RULES.max + 1).fill(row) },
    { checks: [], note: 'private' }, { version: 2, checks: [] },
    { checks: [row, row] }, { checks: [{ ...row, note: 'private' }] },
    { checks: [{ ...row, assessment: 'constructor' }] }, { checks: [{ ...row, domain: '__proto__' }] },
    { checks: [{ ...row, year: 2001.5 }] }]) {
    const text = typeof invalid === 'string' ? invalid : JSON.stringify(invalid);
    expect(() => journal.compare(text)).toThrow();
    expect(() => journal.restore(text)).toThrow();
    expect(journal.rows()).toEqual([row]);
  }
});

// Run the actual embedded script against only the controls declared in the offline HTML.
function mount(rows) {
  const controls = {};
  const document = {
    getElementById: id => controls[id],
    createElement() {
      return {
        ownerDocument: document, children: [], textContent: '', value: '',
        get childElementCount() { return this.children.length; },
        add() {}, contains() { return false; },
        append(...nodes) { this.children.push(...nodes); },
        replaceChildren(...nodes) { this.children = nodes; },
      };
    },
  };
  for (const [, id] of editorHTML().matchAll(/id="(history\w+)"/g)) controls[id] = document.createElement();
  controls.historyDomain.value = row.domain;
  const refresh = vm.runInNewContext(`(${editorSource()})(${JSON.stringify(rows)}, () => {})`, { document, Option: class {} });
  refresh({ year: row.year, lookup() {} });
  return controls;
}
const text = node => [node.textContent, ...node.children.map(text)].join(' ').trim();

test('offline comparison leaves input, selection and current marks intact until explicit replacement', () => {
  const source = editorSource();
  expect(source).not.toMatch(/localStorage|sessionStorage|indexedDB|fetch\(|require\(|innerHTML/);
  expect(editorHTML()).toMatch(/旧版 → 当前.*不代表预测准确率/);
  const ui = mount([row]);
  const old = json([{ ...row, assessment: 'unknown' }]);
  ui.historyInput.value = old;
  ui.historyCompare.onclick();
  expect(text(ui.historyComparison)).toContain('新增 0 变更 1 移除 0 不变 0');
  expect(text(ui.historyComparison)).toContain('变更 · 2020 年 事业 未知 → 混合');
  expect(ui.historyInput.value).toBe(old);
  expect(ui.historyMark.value).toBe('mixed');
  expect(text(ui.historyReview)).toContain('事业 · 混合');
  ui.historyImport.onclick();
  expect(text(ui.historyComparison)).toBe('');
  expect(ui.historyInput.value).toBe('');
  expect(ui.historyMark.value).toBe('unknown');
});

test('editing either side or failing validation clears stale results and does not echo private fields', () => {
  const ui = mount([]);
  const compare = () => { ui.historyCompare.onclick(); return text(ui.historyComparison); };
  ui.historyInput.value = json([]);
  expect(compare()).toContain('旧版和当前都没有标记');
  ui.historyInput.value = json([row]);
  ui.historyInput.oninput();
  expect(text(ui.historyComparison)).toBe('');
  expect(compare()).toContain('混合 → 未标记');
  ui.historyMark.value = 'mixed';
  ui.historySave.onclick();
  expect(text(ui.historyComparison)).toBe('');
  expect(compare()).toContain('不变 1');
  ui.historyRemove.onclick();
  expect(text(ui.historyComparison)).toBe('');
  for (const action of [ui.historyCompare, ui.historyImport]) {
    ui.historyInput.value = json([row]);
    expect(compare()).toContain('移除 1');
    ui.historyInput.value = json([{ ...row, note: 'PRIVATE' }]);
    action.onclick();
    expect(text(ui.historyComparison)).toBe('');
    expect(text(ui.historyStatus)).toContain('未声明字段');
    expect(text(ui.historyStatus)).not.toContain('PRIVATE');
    expect(ui.historyCount.textContent).toBe('暂无标记');
  }
});
