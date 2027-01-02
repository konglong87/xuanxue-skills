'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { analyze } = require('../lib/analyze');
const { chartModel, selectView } = require('../lib/visuals/model');
const { writeChart } = require('../lib/visuals');

const INPUT = Object.freeze({
  birthDate: '1991-02-18',
  birthTime: '09:30',
  longitude: 120.123456,
  utcOffsetMinutes: 480,
  timeZone: 'Asia/Shanghai',
  gender: 'male',
  targetYear: 2026,
});
let tmp;
beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'chart cli '));
});
afterEach(() => fs.rmSync(tmp, { recursive: true, force: true }));
const run = (input, args, cli = '../scripts/calculate') =>
  spawnSync(process.execPath, [require.resolve(cli), ...args], {
    input: JSON.stringify(input),
    encoding: 'utf8',
    cwd: tmp,
  });

test('chart projection uses the actual eight decades and all flow years, not a made-up score', () => {
  const result = analyze(INPUT);
  const model = chartModel(result);
  for (const [index, school] of result.calculation.起运大运.起运流派.entries()) {
    for (const period of school.大运)
      for (const flow of period.流年) {
        const view = selectView(model, { method: index, year: flow.年份 });
        expect(view.period.gz).toBe(period.干支);
        expect(view.flow).toMatchObject({ year: flow.年份, age: flow.虚岁, gz: flow.干支 });
      }
  }
  expect(selectView(model).flow).toMatchObject({ year: 2026, gz: '丙午', god: '正印', links: ['六合'] });
  expect(selectView(model).period.gz).toBe('丙戌');
});

test.each([
  [1989, '出生前'],
  [1992, '童限'],
  [2099, '范围外'],
])('outside a computed decade, %i never selects a false period', (targetYear, note) => {
  const view = selectView(chartModel(analyze({ ...INPUT, targetYear })));
  expect(view.period).toBeNull();
  expect(view.note).toContain(note);
  expect(view.flow.year).toBe(targetYear);
});

test('late Zi variants and methods change independently without mixing day masters', () => {
  const result = analyze({ ...INPUT, birthTime: '23:35', options: { useTrueSolar: false } });
  const model = chartModel(result);
  expect(model.plans).toHaveLength(2);
  for (const [plan, chart] of [result.calculation, result.alternateCalculation].entries()) {
    const view = selectView(model, { plan, method: 1 });
    expect(view.plan.boundary).toBe(chart.四柱结果.采用规则.dayBoundary);
    expect(view.flow.god).toBe(chart.目标流年.天干十神);
    expect(view.method.label).toBe(chart.起运大运.起运流派[1].折算法);
  }
});

test('explicit chart output: standalone offline page + vector image, no raw birth input', () => {
  const proc = run(INPUT, ['--chart', '年运 报告']);
  expect(proc.stderr).toBe('');
  const result = JSON.parse(proc.stdout);
  expect(result.calculation).toEqual(JSON.parse(JSON.stringify(analyze(INPUT).calculation)));
  const { page, image } = result.visuals;
  const html = fs.readFileSync(page, 'utf8');
  const svg = fs.readFileSync(image, 'utf8');
  const script = html.match(/<script>([\s\S]+)<\/script>/)[1];
  expect(html).toContain(`'sha256-${require('crypto').createHash('sha256').update(script).digest('base64')}'`);
  expect(html).toContain('保存图片');
  expect(html).toContain('image/png');
  expect(html).toContain('id="save"');
  expect(html).toContain('id="share"');
  expect(html).toContain('不含个人命盘，不上传');
  expect(html).toContain('顺时而行');
  expect(html).toContain('积微成著');
  expect(svg).toMatch(/^<svg/);
  expect(svg).not.toContain('<script');
  for (const text of [html, svg]) {
    expect(text).toContain('丙午');
    expect(text).toContain('2026');
    expect(text).toContain('data:image/jpeg;base64,');
    expect(text).not.toMatch(
      /1991-02-18|09:30|120\.123456|Asia\/Shanghai|birthDate|utcOffsetMinutes|https:\/\/|fetch\(/,
    );
  }
  expect(run(INPUT, ['--chart', '年运 报告']).status).toBe(1);
  expect(fs.readFileSync(page, 'utf8')).toBe(html);
});

test('no opt-in, incomplete or invalid input, or failed research gate: never writes files', () => {
  expect(JSON.parse(run(INPUT, []).stdout)).not.toHaveProperty('visuals');
  expect(JSON.parse(run({}, ['--chart', 'missing']).stdout).status).toBe('needs_input');
  expect(run({ ...INPUT, options: { typo: true } }, ['--chart', 'invalid']).status).toBe(1);
  expect(run(INPUT, ['--chart']).status).toBe(1);
  const result = analyze(INPUT);
  expect(() => writeChart({ ...result, research: {} }, path.join(tmp, 'bad'))).toThrow();
  expect(fs.readdirSync(tmp)).toEqual([]);
});

test('package CLI can generate both files from outside the project', () => {
  const proc = run(INPUT, ['chart', '--out', 'demo'], '../../../scripts/agent-install/cli');
  expect(proc.status).toBe(0);
  const report = JSON.parse(proc.stdout);
  expect(fs.existsSync(report.visuals.page)).toBe(true);
  expect(fs.existsSync(report.visuals.image)).toBe(true);
});

test('the natal view keeps hidden stems, counts and each pair of pillars on its own calendar', () => {
  const result = analyze({ ...INPUT, birthTime: '23:35', options: { useTrueSolar: false } });
  const model = chartModel(result);
  for (const [i, calc] of [result.calculation, result.alternateCalculation].entries()) {
    const plan = model.plans[i];
    expect(plan.distribution.map(d => d.visible)).toEqual(Object.values(calc.命盘详情.五行统计.明八字));
    expect(plan.distribution.map(d => d.hidden)).toEqual(Object.values(calc.命盘详情.五行统计.藏干));
    for (const p of plan.pillars) {
      const source = calc.命盘详情.四柱[p.name[0]];
      expect(p.hidden.map(h => h.label)).toEqual(source.藏干.map(h => `${h.干} ${h.十神}`));
      expect(p.god).toBe(source.天干十神);
    }
    expect(plan.pairs).toHaveLength(6);
  }
});

test('natal poster is a separate image and records real relationships, not raw input', () => {
  const files = writeChart(analyze(INPUT), path.join(tmp, '盘'));
  const image = fs.readFileSync(files.natal, 'utf8');
  expect(image).toContain('四柱详盘');
  expect(image).toContain('甲 正官');
  expect(image).toContain('相害、相刑');
  expect(image).not.toMatch(/<script|1991-02-18|09:30|120\.123456/);
  expect(fs.readFileSync(files.page, 'utf8')).toContain('四柱详盘');
});
