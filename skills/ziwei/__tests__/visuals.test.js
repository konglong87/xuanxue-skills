'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { analyze } = require('../lib/analyze');
const { chartModel, selectView } = require('../lib/visuals/model');
const { poster } = require('../lib/visuals/poster');
const { writeChart } = require('../lib/visuals');

const input = {
  birthDate: '1990-01-01',
  birthTime: '12:00',
  longitude: 121.473456,
  utcOffsetMinutes: 480,
  gender: 'male',
};
const report = (targetYear = 2026) => analyze({ ...input, targetYear });
const { calculation } = report().supplement;

let tmp;
beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ziwei chart '));
});
afterEach(() => fs.rmSync(tmp, { recursive: true, force: true }));

test('traditional outer ring uses the original palace relations and preserves brightness', () => {
  const model = chartModel(report());
  const grid = Array(16).fill(' ');
  for (const p of model.palaces) {
    grid[p.y * 4 + p.x] = p.branch;
    const { focus, allies, opposite } = selectView(model, { branch: p.branch });
    const natal = calculation.宫位[p.index];
    expect(focus.name).toBe(natal.宫名);
    expect(allies.map(a => a.branch)).toEqual(natal.关系.三方);
    expect(opposite.branch).toBe(natal.关系.对宫);
  }
  expect(grid.join('')).toBe('巳午未申辰  酉卯  戌寅丑子亥');
  const lights = model.palaces.flatMap(p => p.stars.map(s => s.light));
  expect(lights).toContain(null);
  const p = model.palaces.find(p => p.stars.length);
  const svg = poster(selectView(model));
  expect(svg).toContain(p.gz);
  expect(svg).not.toMatch(/undefined|null/);
});

test('不 is a valid brightness value, not an empty placeholder', () => {
  const model = chartModel(analyze({ ...input, birthDate: '1990-01-03', targetYear: 2026 }));
  expect(poster(selectView(model))).toContain('>不</text>');
});

test('every year maps to the correct decade, virtual age, dynamic names and three distinct transformation layers', () => {
  const source = report();
  const model = chartModel(source);
  const dto = source.supplement.advanced;
  expect(model.periods.filter(p => p.decade)).toHaveLength(12);
  expect(model.periods.flatMap(p => p.years.map(y => y.year))).toEqual(dto.年运表.map(row => row.年份));
  for (const row of dto.年运表) {
    const view = selectView(model, { year: row.年份, branch: '卯' });
    const d = row.大限序号 === null ? null : dto.大限[row.大限序号 - 1];
    expect(view.flow.age).toBe(row.虚岁);
    expect(view.annualPalace.name).toBe(row.流年.宫名);
    expect(view.decadePalace?.name).toBe(d?.宫名);
    expect(view.focus.branch).toBe('卯');
    expect(view.palaces.map(p => p.annualName)).toEqual(row.流年.宫名表);
    if (d) expect(view.palaces.map(p => p.decadeName)).toEqual(d.宫名表);
    const stars = view.palaces.flatMap(p => p.stars);
    for (const [level, changes] of [dto.本命四化, d?.四化 || [], row.流年.四化].entries()) {
      const actual = stars.filter(s => s.marks[level]).map(s => s.name + s.marks[level]);
      expect(actual.sort()).toEqual(changes.map(t => t.星曜 + t.四化).sort());
    }
  }
});

test.each([
  [1989, '童限'],
  [2200, '大限范围外'],
])('outside decades: %i keeps its own year and never borrows a decade', (year, note) => {
  const view = selectView(chartModel(report(year)));
  expect(view.decade).toBeNull();
  expect(view.period.label).toContain(note);
  expect(view.flow.year).toBe(year);
  expect(poster(view)).toContain(note);
  expect(poster(view)).not.toContain('>限</text>');
});

test('JSON round-trip rebuilds the omitted year table with the chart calendar year', () => {
  const source = report();
  const serialized = JSON.parse(JSON.stringify(source));
  expect(serialized.supplement.advanced).not.toHaveProperty('年运表');
  expect(chartModel(serialized)).toEqual(chartModel(source));
  expect(selectView(chartModel(serialized)).flow).toMatchObject({ year: 2026, age: 38, gz: '丙午' });
});

test('offline output has hashed CSP, scriptless SVG, no raw birth inputs and no overwrite', () => {
  const directory = path.join(tmp, '星 盘');
  const source = report();
  const paths = writeChart(source, directory);
  expect(paths).toEqual({ page: path.join(directory, 'index.html'), image: path.join(directory, 'ziwei.svg'),
    report: path.join(directory, 'report.html'), text: path.join(directory, 'report.md') });
  const html = fs.readFileSync(paths.page, 'utf8');
  const svg = fs.readFileSync(paths.image, 'utf8');
  for (const tag of ['style', 'script']) {
    const content = html.split(`<${tag}>`)[1].split(`</${tag}>`)[0];
    const hash = createHash('sha256').update(content).digest('base64');
    expect(html).toContain(`${tag}-src 'sha256-${hash}'`);
  }
  expect(html).toContain("default-src 'none'");
  expect(html).toContain('image/png');
  expect(svg).toMatch(/^<svg/);
  expect(svg.match(/data-branch=/g)).toHaveLength(12);
  expect(svg).not.toMatch(/<script|foreignObject|\bon\w+=|href=|tabindex/iu);
  expect(svg).toEqual(poster(selectView(chartModel(source))));
  for (const text of [html, svg]) {
    expect(text).toContain('2026');
    expect(text).toContain('丙午');
    expect(text).not.toMatch(
      /1990-01-01|12:00|121\.473456|birthDate|birthTime|gender|utcOffsetMinutes|出生年|alternatives|https:\/\/|fetch\(/,
    );
  }
  expect(() => writeChart(source, directory)).toThrow();
  expect(fs.readFileSync(paths.image, 'utf8')).toBe(svg);
});

test('unverified, incomplete and mismatched reports cannot create any chart files', () => {
  const { supplement } = report();
  const invalid = [
    { status: 'needs_input', supplement },
    { status: 'ready', supplement: { ...supplement, verification: { status: 'failed' } } },
    { status: 'ready', supplement: { ...supplement, advanced: null } },
    { status: 'ready', supplement: { ...supplement, calculation: { ...calculation, 宫位: [] } } },
    { status: 'ready', supplement: { ...supplement, advanced: { ...supplement.advanced, 年运表: [] } } },
  ];
  for (const item of invalid) expect(() => writeChart(item, path.join(tmp, 'bad'))).toThrow();
  expect(fs.readdirSync(tmp)).toEqual([]);
});

test('chart CLI writes both files outside the repo without serializing the year table', () => {
  const proc = spawnSync(process.execPath, [require.resolve('../scripts/calculate'), '--chart', '紫微'], {
    cwd: tmp,
    encoding: 'utf8',
    input: JSON.stringify({ ...input, targetYear: 2026 }),
  });
  expect(proc.stderr).toBe('');
  expect(proc.status).toBe(0);
  const result = JSON.parse(proc.stdout);
  expect(result.supplement.advanced).not.toHaveProperty('年运表');
  expect(fs.readFileSync(result.visuals.image, 'utf8')).toEqual(poster(selectView(chartModel(result))));
  expect(fs.readFileSync(result.visuals.page, 'utf8')).toContain('三方四正');
});
