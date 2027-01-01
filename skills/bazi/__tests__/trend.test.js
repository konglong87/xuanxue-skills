'use strict';
const { runInNewContext } = require('node:vm');
const { analyze } = require('../lib/analyze');
const { chartModel, selectView } = require('../lib/visuals/model');
const { renderTimeline } = require('../lib/visuals/timeline');
const { atlas } = require('../lib/visuals/atlas');

// The offline page serializes these functions separately, without module scope.
const draw = runInNewContext(`(${renderTimeline.toString()})`);
const save = runInNewContext(`(${atlas.toString()})`);
function node(tag, textContent = '', className) {
  return {
    tag, textContent: String(textContent ?? ''), className, children: [], attributes: {}, style: {},
    setAttribute(key, value) { this.attributes[key] = value; },
    append(...children) { this.children.push(...children); },
    replaceChildren(...children) { this.children = children; },
  };
}
const flatten = root => [root, ...root.children.flatMap(flatten)];
const text = root => flatten(root).map(item => item.textContent).filter(Boolean).join(' ');
const buttons = root => flatten(root).filter(item => item.tag === 'button');
function viewer() {
  const roots = {}, choose = jest.fn();
  const el = id => roots[id] ??= node('div');
  return { roots, choose, show: view => draw(view, 'life', el, node, choose) };
}

let model;
beforeAll(() => {
  model = chartModel(analyze({ birthDate: '1991-02-18', birthTime: '23:35', gender: 'male',
    longitude: 120, utcOffsetMinutes: 480, targetYear: 2026, options: { useTrueSolar: false } }));
});

test('ten buttons follow the selected chart and method; both year pickers restore their own focus', () => {
  const { show, roots, choose } = viewer();
  for (const plan of [0, 1]) for (const method of [0, 1]) {
    const view = selectView(model, { plan, method });
    const { period, flow } = view;
    show(view);
    const bars = buttons(roots.lifeTrend);
    expect(bars).toHaveLength(10);
    expect(bars.map(text)).toEqual(period.years.map((year, i) => `${period.counts[i]} ${year}`));
    expect(bars.filter(b => b.attributes['aria-pressed'] === 'true')).toEqual([bars[period.years.indexOf(flow.year)]]);
    bars[0].onclick();
    expect(choose).toHaveBeenLastCalledWith(period.from, 'lifeTrend');
    const cells = buttons(roots.heatmap);
    expect(cells).toHaveLength(80);
    cells[0].onclick();
    expect(choose).toHaveBeenLastCalledWith(view.method.periods[0].from, 'heatmap');

    const svg = save(view, '', 'life');
    expect(svg).toBe(atlas(view, '', 'life'));
    expect(svg).toContain('viewBox="0 0 1080 1440"');
    const [trend, map] = svg.split('八步大运 · 流年关系分布');
    expect(trend).toContain('十年趋势');
    const labels = part => [...part.matchAll(/<text [^>]*>(\d+)<\/text>/g)].map(m => Number(m[1]));
    expect(labels(trend)).toEqual(period.years.flatMap((year, i) => [period.counts[i], year]));
    expect(labels(map).slice(view.heat.length)).toEqual(view.method.periods.flatMap(p =>
      p.years.flatMap((year, i) => [year, p.counts[i]])));
  }
});

test('flat totals still show swapped positions, changed labels and multiple relations counted once', () => {
  const view = selectView(model, { plan: 1, method: 1 });
  const { plan, period } = view;
  const [first, second] = period.years.map(year => plan.years[year]);
  const before = { annualCount: 2, links: [
    ['年柱甲子', `流年${first.gz}`, '六冲'], ['日柱乙丑', `流年${first.gz}`, '相害'],
  ] };
  const overlay = { annualCount: 2, links: [
    ['月柱甲子', `流年${second.gz}`, '天干五合、六合'], ['日柱乙丑', `流年${second.gz}`, '相刑'],
    ['时柱丙寅', `大运${period.gz}`, '仅大运'],
  ] };
  const sample = { ...view, flow: second, overlay,
    period: { ...period, counts: [2, 2, ...period.counts.slice(2)] },
    plan: { ...plan, overlays: { [`${period.gz}:${first.gz}`]: before, [`:${first.gz}`]: { links: [] } } } };
  const { show, roots } = viewer();
  show(sample);
  const output = text(roots.lifeTrend);
  for (const label of ['持平', '新增 月柱甲子：天干五合、六合', '不再出现 年柱甲子：六冲', '关系变化 日柱乙丑：相害 → 相刑']) {
    expect(output).toContain(label);
  }
  const svg = save(sample, '', 'life');
  expect(svg).toContain('年柱甲子、日柱乙丑');
  expect(svg).toContain('月柱甲子、日柱乙丑');
  expect(output + svg).not.toMatch(/仅大运|吉凶分|undefined/);
});

test('increases, decreases and zero counts use only the current decade; leaving it clears the trend', () => {
  const { show, roots } = viewer();
  const base = model.plans[0].methods[0].periods[2];
  const period = { ...base, counts: [1, 0, 0, 1, ...base.counts.slice(4)] };
  const overlays = {};
  ['本运首年', '减少 1 组', '持平', '增加 1 组'].forEach((label, i) => {
    const original = selectView(model, { year: period.years[i] });
    const annualCount = period.counts[i];
    const links = annualCount ? [['年柱甲子', `流年${original.flow.gz}`, '六合']] : [];
    const overlay = { annualCount, links };
    overlays[`${period.gz}:${original.flow.gz}`] = overlay;
    const view = { ...original, period, overlay, plan: { ...original.plan, overlays } };
    show(view);
    expect(text(roots.lifeTrend)).toContain(label);
    if (i === 2) expect(text(roots.lifeTrend)).toContain('两年均未见');
    expect(save(view, '', 'life')).toContain(label);
  });
  const outside = { ...selectView(model), flow: { year: 1989 }, period: null, note: '出生前', overlay: null };
  show(outside);
  expect(buttons(roots.lifeTrend)).toHaveLength(0);
  expect(buttons(roots.heatmap)).toHaveLength(80);
  expect(save(outside, '', 'life')).not.toContain('十年趋势');
});
