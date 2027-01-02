'use strict';
const { analyze, buildEvidenceIndex, validateClaims } = require('../lib/analyze');
const { reading } = require('../lib/reading');
const { readingFiles } = require('../../_shared/reading-page');
const { checkReport } = require('../../_shared/report-format');

const birth = { birthDate: '1997-09-13', birthTime: '23:26', longitude: 120, utcOffsetMinutes: 480,
  gender: 'male', targetYear: 2026, options: { useTrueSolar: false, dayBoundary: '00:00' } };
const result = analyze(birth);
const index = result.evidenceIndex;
const find = (source, field) => index.find(row => row.source === source && row.field === field);
const day = find('calculation.四柱结果', '日');
const alternateDay = find('alternateCalculation.四柱结果', '日');
const year = find('calculation.目标流年', '年份');
const clone = value => JSON.parse(JSON.stringify(value));

test('two finite, disjoint indexes project exact scalar values, not input, history or prose', () => {
  expect(day.value).toBe('戊午');
  expect(alternateDay.value).toBe('己未');
  expect(find('calculation.命盘详情.四柱.时', '天干十神').value).toBe('偏财');
  expect(find('alternateCalculation.命盘详情.四柱.时', '天干十神').value).toBe('正官');
  expect(new Set(index.map(row => row.id)).size).toBe(index.length);
  expect(Object.isFrozen(index) && index.every(Object.isFrozen)).toBe(true);
  expect(buildEvidenceIndex(clone(result))).toEqual(index);
  for (const { source, field, value } of index) {
    expect(['string', 'boolean', 'number']).toContain(typeof value);
    expect(source.split('.').reduce((obj, key) => obj[key], result)[field]).toBe(value);
  }
  expect(JSON.stringify(index)).not.toMatch(/input|history|longitude|1997-09-13|23:26|依据|限制|说明|反证/);
  for (const side of ['main:', 'alternate:']) {
    const batch = index.filter(row => row.id.startsWith(side));
    expect(validateClaims(result, clone(batch))).toEqual(batch);
  }
});

test('claims must be exact, nonempty and unique; no coercion, unlisted fields or extra text', () => {
  const { id, source, field, value } = day;
  const getter = jest.fn(() => value);
  const accessor = Object.defineProperty({ id, source, field }, 'value', { get: getter, enumerable: true });
  for (const invalid of [null, [], {}, '日柱戊午', [value], [null], new Array(1), [accessor],
    [day, day], [day, { ...year, value: '2026' }], [{ ...day, value: [value] }], [{ ...day, value: value + ' ' }],
    [{ ...day, field: '月' }], [{ ...day, source: 'calculation.input' }], [{ ...day, field: '__proto__' }],
    [{ ...day, text: '自由发挥' }], [{ source, field, value }], [{ ...day, id: 'made-up' }],
    [{ ...day, value: { value } }], [{ ...day, [Symbol('extra')]: true }]]) {
    expect(() => validateClaims(result, invalid)).toThrow(/claims/);
  }
  const forged = { id: 'main:00:00:calculation.input.birthDate', source: 'calculation.input', field: 'birthDate', value: birth.birthDate };
  expect(() => validateClaims({ ...result, evidenceIndex: [forged] }, [forged])).toThrow(/id/);
  expect(getter).not.toHaveBeenCalled();
});

test('reject mismatched or mixed charts even when two values coincide', () => {
  const sameYear = find('alternateCalculation.目标流年', '年份');
  expect(sameYear.value).toBe(year.value);
  expect(() => validateClaims(result, [{ ...year, source: sameYear.source }])).toThrow(/source/);
  expect(() => validateClaims(result, [{ ...day, value: alternateDay.value }])).toThrow(/value/);
  expect(() => validateClaims(result, [year, sameYear])).toThrow(/跨盘/);
  expect(() => buildEvidenceIndex({ ...result, alternateCalculation: null })).toThrow();
  expect(() => buildEvidenceIndex({ ...result, alternateStructure: result.structure })).toThrow();
  expect(() => validateClaims({ ...result, research: null }, [day])).toThrow();
  expect(() => buildEvidenceIndex(analyze({}))).toThrow();
});

test('single chart before birth has no alternate, annual god or personal layer claims', () => {
  const single = analyze({ ...birth, birthTime: '12:00', targetYear: 1995 });
  expect(single.evidenceIndex.every(row => row.id.startsWith('main:'))).toBe(true);
  expect(single.evidenceIndex.filter(row => row.source === 'calculation.目标流年').map(row => row.field))
    .toEqual(['年份', '干支', '天干', '地支']);
  expect(() => validateClaims(single, [alternateDay])).toThrow();
  expect(reading(single)[2].evidence.rows.every(row => row.source === 'calculation.目标流年')).toBe(true);
});

const render = (sections, skill = 'bazi') => readingFiles({ skill, title: '研读', year: birth.targetYear, sections, figures: [] });

test('each conclusion discloses only its chart’s validated evidence, retaining CSP and unchanged Markdown', () => {
  const sections = reading(result);
  const plain = sections.map(({ title, paragraphs }) => ({ title, paragraphs }));
  const files = render(sections);
  const html = files['report.html'];
  expect(checkReport(html)).toBe(true);
  expect(html).not.toMatch(/<script|onclick=|unsafe-inline|1997-09-13|23:26/);
  expect(files['report.md']).toBe(render(plain)['report.md']);
  expect(render(sections, 'wealth-career')).toEqual(render(plain, 'wealth-career'));
  const disclosures = html.match(/<details class="reading-evidence">[\s\S]*?<\/details>/g);
  expect(disclosures).toHaveLength(8);
  disclosures.forEach((detail, i) => {
    const { rows, conclusion, scope } = sections[i].evidence;
    expect(detail).toContain(`<summary>${conclusion}`);
    expect(detail).toContain(scope);
    expect(detail).toContain('查看依据');
    const ids = [...detail.matchAll(/data-evidence-id="([^"]+)"/g)].map(match => match[1]);
    expect(ids.every(id => id.startsWith(i < 4 ? 'main:' : 'alternate:'))).toBe(true);
    expect(validateClaims(result, rows.map(({ label, ...claim }) => claim)).map(row => row.id)).toEqual(ids);
  });
});

test('HTML escapes disclosure labels, identifiers, values and paths', () => {
  const text = '"><script>alert(1)</script>';
  const evidence = { scope: text, conclusion: text, rows: [{ id: text, source: text, field: text, label: text, value: text }] };
  const html = render([{ title: '核对', paragraphs: [], evidence }])['report.html'];
  expect(checkReport(html)).toBe(true);
  expect(html).toContain('&quot;&gt;&lt;script&gt;');
});

test('CLI recomputes the selected chart, requires a pinned year, and never returns the submitted data', () => {
  const { spawnSync } = require('node:child_process');
  const cli = require.resolve('../../../scripts/agent-install/cli');
  const run = (data, ...args) => spawnSync(process.execPath, [cli, 'check-claims', ...args], {
    input: JSON.stringify(data), encoding: 'utf8', timeout: 10000,
  });
  const request = { birth, claims: [day, year] };
  const ok = run(request);
  expect(ok.status).toBe(0);
  expect(JSON.parse(ok.stdout)).toEqual({ status: 'verified', count: 2, scope: 'main', note: expect.stringContaining('不验证自由文本') });
  expect(JSON.parse(run({ birth, claims: [alternateDay] }).stdout).scope).toBe('alternate');
  for (const invalid of [run(request, '--other'), run({ ...request, evidenceIndex: index }),
    run({ ...request, birth: { ...birth, targetYear: undefined } }), run({ ...request, birth: { targetYear: 2026 } }),
    run({ ...request, birth: { ...birth, targetYear: 2027 } }), run({ birth, claims: [day, alternateDay] }),
    run({ birth, claims: [{ ...day, value: 'private-value' }] })]) {
    expect(invalid.status).toBe(1);
    expect(invalid.stdout).toBe('');
    expect(JSON.parse(invalid.stderr).status).toBe('error');
    expect(invalid.stderr).not.toMatch(/1997-09-13|private-value/);
  }
});
