'use strict';
const { runInNewContext } = require('node:vm');
const { normalizeHistory, RULES } = require('../../_shared/history-check');
const { projectHistory, renderHistory } = require('../../_shared/history-view');
const { baziHistory } = require('../lib/visuals/history');
const { selectView } = require('../lib/visuals/model');

// Exercise the same detached function as the offline page, without a browser dependency.
const draw = runInNewContext(`(${renderHistory.toString()})`);
const render = (root, rows, view, onYear) => draw(root, rows, view && baziHistory(view), onYear, RULES);
function container() {
  const doc = {
    createElement(tag) {
      return {
        tag, ownerDocument: doc, children: [], attributes: {}, textContent: '',
        setAttribute(key, value) { this.attributes[key] = value; },
        append(...children) { this.children.push(...children); },
        replaceChildren(...children) { this.children = children; },
        contains(node) { return this === node || this.children.some(child => child.contains(node)); },
        focus() { doc.activeElement = this; },
      };
    },
  };
  return doc.createElement('section');
}
const flatten = node => [node, ...node.children.flatMap(flatten)];
const text = node => flatten(node).map(el => el.textContent).join(' ');
const buttons = node => flatten(node).filter(el => el.tag === 'button');
const rows = [
  { year: 2022, domain: 'study', assessment: 'unknown' },
  { year: 2020, domain: 'career', assessment: 'support' },
  { year: 2020, domain: 'relationship', assessment: 'counter' },
];
const model = {
  target: 2022, questions: {}, plans: [{
    boundary: '23:00', pillars: [{}, {}, { gz: '己未' }], overlays: {},
    methods: [
      { label: '按时辰天数折算', periods: [{ gz: '丁亥', years: [2020, 2022] }] },
      { label: '按分钟折算', periods: [{ gz: '戊子', years: [2020] }] },
    ],
    years: {
      1989: { year: 1989, age: null, gz: '己巳', god: '比肩', links: [] },
      2020: { year: 2020, age: 30, gz: '庚子', god: '伤官', links: ['相害'] },
      2022: { year: 2022, age: 32, gz: '壬寅', god: '正财', links: [] },
    },
  }],
};

test('projects fresh, enum-only checks without private fields or raw request data', () => {
  expect(projectHistory({ history: null })).toEqual([]);
  expect(projectHistory({})).toEqual([]);
  const history = normalizeHistory({ checks: rows });
  const projected = projectHistory({ history });
  expect(projected).toEqual(rows);
  expect(projected[0]).not.toBe(history.checks[0]);
  const checks = [{ ...rows[0], note: 'PRIVATE' }, ...Object.keys(rows[0]).map(key => ({ ...rows[0], [key]: 'PRIVATE' }))];
  expect(projectHistory({ input: 'PRIVATE', history: { checks } })).toEqual([rows[0]]);
});

test('groups marks by year and uses that year’s calculations without turning labels into events', () => {
  const root = container();
  const onYear = jest.fn();
  render(root, rows, selectView(model), onYear);
  expect(root.hidden).toBe(false);
  const output = text(root);
  for (const label of ['用户标记', '事业 · 支持', '关系 · 反例', '学习 · 未知', '命盘计算', '证据来源', '己未', '立春', '推断边界']) {
    expect(output).toContain(label);
  }
  expect(output).not.toMatch(/命中率|准确率|undefined|%/);
  const items = flatten(root).filter(node => node.tag === 'li');
  expect(items).toHaveLength(2);
  expect(text(items[0])).toMatch(/2020 年.*丁亥大运.*庚子流年.*伤官.*相害/);
  expect(text(items[1])).toMatch(/2022 年.*壬寅流年.*无列示关系/);
  const [first, second] = buttons(root);
  expect(second.attributes['aria-pressed']).toBe('true');
  first.focus();
  first.onclick();
  expect(onYear).toHaveBeenCalledWith(2020);
  render(root, rows, selectView(model, { year: 2020, method: 1 }), onYear);
  expect(root.ownerDocument.activeElement).toBe(buttons(root)[0]);
  expect(text(root)).toMatch(/按分钟折算.*戊子大运.*不在本法大运范围内/);
  expect(text(root)).not.toContain('丁亥');
});

test('missing and pre-birth years never borrow the selected flow; clearing removes private marks', () => {
  const root = container();
  render(root, [
    { year: 1989, domain: 'health', assessment: 'mixed' },
    { year: 2100, domain: 'other', assessment: 'unknown' },
  ], selectView(model), jest.fn());
  expect(text(root)).toMatch(/健康 · 混合.*出生前.*其他 · 未知.*计算依据未知/);
  expect(text(root)).not.toMatch(/己巳|壬寅|正财/);
  expect(buttons(root)).toHaveLength(0);
  render(root, []);
  expect(root.hidden).toBe(true);
  expect(root.children).toHaveLength(0);
});
