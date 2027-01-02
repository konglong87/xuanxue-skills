'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { analyze } = require('../lib/analyze');
const { chartModel, selectView } = require('../lib/visuals/model');
const { explain } = require('../lib/insight');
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

test('离线判读换宫、跨限、未起限和超限只用选中四宫的当年标记', () => {
  // 与 core/ziwei/__tests__/advanced.test.js 的独立对照样本相同，额外保留超限行。
  const source = analyze({ birthDate: '2000-09-18', birthTime: '10:30', gender: 'female',
    longitude: 120, utcOffsetMinutes: 480, targetYear: 2500,
    options: { useTrueSolar: false, dayBoundary: '00:00', yearBoundary: 'lunar-new-year' } });
  const model = JSON.parse(JSON.stringify(chartModel(source)));
  const read = (year, branch) => explain(selectView(model, { year, branch }));
  const spring = read(2026, '卯');
  expect(spring.combo).toMatch(/双主星同宫.*天机（旺）.*巨门（庙）.*追问改变了方案/);
  expect(spring.layers).toMatch(/大限·[^。]*天机化忌.*流年·[^。]*天机化权.*同星异化/);
  expect(spring.layers).toContain('反复修改的次数变了吗');
  expect(read(2026, '亥').layers).toMatch(/天同化忌.*天同化禄/);
  const empty = read(2026, '酉');
  expect(empty.combo).toContain('无主星，不借对宫星');
  expect(empty.combo).not.toMatch(/天机|巨门/);
  expect(empty.relations).toMatch(/对宫：.*天机.*巨门/);
  expect(read(2000, '卯').layers).toContain('同星同化');
  expect(read(2002, '丑').layers).toContain('太阳、太阴同宫不同星');
  for (const year of [2000, 2026, 2032, 2033, 2122, 2500]) {
    const dto = source.supplement.advanced;
    const row = dto.年运表.find(r => r.年份 === year);
    const d = dto.大限.find(item => item.序号 === row.大限序号);
    for (const p of dto.宫位) {
      const note = read(year, p.地支);
      expect(Object.values(note).join('')).not.toMatch(/undefined|null|NaN|\[object Object\]/);
      expect(note.layers).toContain(`${year}年，本命${p.宫名}对应`);
      expect(note.layers).toContain(`流年${row.流年.宫名表[p.索引]}`);
      if (d) expect(note.layers).toContain(`大限${d.宫名表[p.索引]}`);
      else expect(note.layers).not.toMatch(/大限·|大限四化|大限\p{Script=Han}+宫/u);
      for (const [name, marks] of [['本命', dto.本命四化], ['大限', d?.四化], ['流年', row.流年.四化]]) {
        if (!marks) continue;
        const local = marks.filter(t => p.三方四正.四正.includes(t.宫位索引));
        if (!local.length) expect(note.layers).toContain(`${name}四化未落这四宫`);
        else expect(local.some(t => note.layers.includes(`${name}·${t.宫名}（${t.地支}）${t.星曜}化${t.四化}`))).toBe(true);
      }
    }
  }
  expect(read(2026, '卯')).toEqual(spring);
  expect(() => read(2200, '卯')).toThrow(/年运表/);
});

test('离线年运表只按干支保存共用事实，不逐年逐宫复制判读', () => {
  const model = chartModel(report());
  expect(Object.keys(model.annualNames)).toHaveLength(12);
  expect(Object.keys(model.annualChanges)).toHaveLength(10);
  expect(Buffer.byteLength(JSON.stringify(model))).toBeLessThan(32 * 1024);
  for (const row of model.periods.flatMap(p => p.years)) {
    expect(Object.keys(row).sort()).toEqual(['age', 'branch', 'gz', 'year']);
  }
});

test('offline output has hashed CSP, scriptless SVG, no raw birth inputs and no overwrite', () => {
  const directory = path.join(tmp, '星 盘');
  const source = report();
  const paths = writeChart(source, directory);
  expect(paths).toEqual({ page: path.join(directory, 'index.html'), image: path.join(directory, 'ziwei.svg'),
    report: path.join(directory, 'report.html'), text: path.join(directory, 'report.md') });
  const html = fs.readFileSync(paths.page, 'utf8');
  const svg = fs.readFileSync(paths.image, 'utf8');
  expect(html).toContain('id="insight-title"');
  expect(html).toContain('四化联动');
  const note = explain(selectView(chartModel(source)));
  for (const file of [paths.report, paths.text]) {
    const text = fs.readFileSync(file, 'utf8');
    for (const part of Object.values(note)) expect(text).toContain(part);
  }
  for (const tag of ['style', 'script']) {
    const content = html.split(`<${tag}>`)[1].split(`</${tag}>`)[0];
    const hash = createHash('sha256').update(content).digest('base64');
    expect(html).toContain(`${tag}-src 'sha256-${hash}'`);
  }
  expect(html).toContain("default-src 'none'");
  expect(html).toContain('image/png');
  expect(html).toContain('id="save"');
  expect(html).toContain('id="share"');
  expect(html).toContain('不含个人命盘，不上传');
  expect(html).toContain('循光而望');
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

test('历史复核只引用紫微本盘年运表，不向截图注入标记或借用目标年', () => {
  const { ziweiHistory } = require('../lib/visuals/viewer');
  const checks = [{ year: 2024, domain: 'career', assessment: 'counter' }];
  const result = analyze({ ...input, targetYear: 2026, history: { checks } });
  const model = chartModel(JSON.parse(JSON.stringify(result)));
  expect(model.history).toEqual(checks);
  const review = ziweiHistory(model, 2026);
  const view = selectView(model, { year: 2024 });
  expect(review.source).toContain(model.policy);
  expect(review.lookup(2024).facts).toContain(`甲辰流年 · 流年命宫在本命${view.annualPalace.name}`);
  expect(review.lookup(2024).facts).toContain(`大限命宫在本命${view.decadePalace.name}`);
  expect(review.lookup(1900)).toBeNull();
  expect(poster(view)).not.toMatch(/counter|career|历史回溯/);
});
