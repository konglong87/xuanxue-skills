#!/usr/bin/env node
'use strict';

const assert = require('assert/strict');
const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const { qimenInput, palmInput } = require('../tests/fixtures/skill-inputs');
const TARGET_YEAR = 2026;
const LICHUN_SAMPLE = Object.freeze({
  birthDate: '2024-02-04', birthTime: '08:30', utcOffsetMinutes: 0,
  longitude: 0, gender: 'male', targetYear: TARGET_YEAR,
});
const checks = {
  core: 0,
  baziCli: 0,
  domains: 0,
  qimen: 0,
  palm: 0,
  safety: 0,
  ziwei: 0,
};

function check(category, assertion) {
  assertion();
  checks[category] += 1;
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function isDeepFrozen(value, seen = new Set()) {
  if (!value || typeof value !== 'object' || seen.has(value)) return true;
  seen.add(value);
  return Object.isFrozen(value)
    && Object.values(value).every(item => isDeepFrozen(item, seen));
}

function runBaziCli(input, args = []) {
  return spawnSync(process.execPath, [path.join(ROOT, 'skills/bazi/scripts/calculate.js'), ...args], {
    input,
    encoding: 'utf8',
    cwd: ROOT,
  });
}

function verifyCore() {
  const core = require('../core');
  check('core', () => assert.deepEqual(Object.keys(core), [
    'ganzhi', 'calendar', 'direction', 'naqi', 'gua', 'ziwei',
  ]));
  check('core', () => assert.equal(typeof core.ganzhi.tenGodStructure, 'function'));
  check('core', () => assert.equal(typeof core.ganzhi.marriageSignals, 'function'));
  check('core', () => assert.equal(typeof core.calendar.baziChart, 'function'));
  check('core', () => assert.equal(typeof core.direction.declination, 'function'));
  check('core', () => assert.equal(typeof core.naqi.zoneOf, 'function'));
  check('core', () => assert.equal(typeof core.ziwei.ziweiChart, 'function'));
}

function checkLichun(calculation) {
  const { 年, 月, 采用规则 } = calculation.四柱结果;
  assert.deepEqual([年, 月, 采用规则.节气参考时间], ['甲辰', '丙寅', '2024-02-04T16:30:00']);
  assert.deepEqual(calculation.起运大运.起运流派.map(s => [s.顺排, s.大运[0].干支]), [
    [true, '丁卯'], [true, '丁卯'],
  ]);
}

function verifyChartEvidence(birth, chart) {
  const claim = chart.evidenceIndex.find(c => c.source === 'calculation.四柱结果' && c.field === '日');
  check('baziCli', () => assert.equal(claim.value, chart.calculation.四柱结果.日));
  const html = fs.readFileSync(chart.visuals.report, 'utf8');
  check('baziCli', () => assert.ok(html.includes(`data-evidence-id="${claim.id}"`) && html.includes('查看依据')));
  const verify = value => spawnSync(process.execPath, [path.join(ROOT, 'scripts/agent-install/cli.js'), 'check-claims'], {
    input: JSON.stringify({ birth, claims: [{ ...claim, value }] }), encoding: 'utf8', cwd: ROOT,
  });
  check('baziCli', () => assert.equal(JSON.parse(verify(claim.value).stdout).status, 'verified'));
  check('safety', () => assert.equal(verify('错误值').status, 1));
}

function verifyChartExport() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bazi-visual-'));
  try {
    const dir = path.join(tmp, 'chart');
    const history = { checks: [{ year: 2020, domain: 'career', assessment: 'counter' }] };
    const birth = { ...LICHUN_SAMPLE, birthDate: '1991-02-18', history };
    const chart = runBaziCli(JSON.stringify(birth), ['--chart', dir]);
    check('baziCli', () => assert.equal(chart.status, 0));
    const result = JSON.parse(chart.stdout);
    verifyChartEvidence(birth, result);
    const { visuals, calculation, layers, flowCalendar } = result;
    const window = runBaziCli(JSON.stringify({ ...LICHUN_SAMPLE, targetYear: undefined, birthTime: undefined,
      birthTimeRange: { start: '08:27:06', end: '08:27:08' } }), ['--birth-window', '--out', path.join(tmp, 'window')]);
    check('baziCli', () => assert.equal(window.status, 0));
    const receipt = JSON.parse(window.stdout);
    check('baziCli', () => assert.equal(receipt.count, 2));
    for (const file of Object.values(receipt.visuals)) {
      check('baziCli', () => assert.match(fs.readFileSync(file, 'utf8'), /癸卯[\s\S]*08:27:07[\s\S]*甲辰/));
    }
    const long = fs.readFileSync(visuals.long, 'utf8');
    const page = fs.readFileSync(visuals.page, 'utf8');
    check('baziCli', () => assert.match(page, /id="share"/));
    check('baziCli', () => assert.equal(flowCalendar.months.length, 12));
    check('baziCli', () => assert.ok(flowCalendar.months.every(m => long.includes(m.start))));
    check('baziCli', () => assert.ok(page.includes('保存长图') && page.includes('历史回溯') && page.includes('dayPick')));
    check('baziCli', () => assert.ok(page.includes('id="lifeTrend"') && page.includes('id="historyExport"')));
    check('baziCli', () => assert.match(fs.readFileSync(visuals.life, 'utf8'), /十年趋势/));

    check('baziCli', () => assert.doesNotMatch(long, /1991-02-18|history|counter|<script|undefined/));
    check('baziCli', () => assert.match(fs.readFileSync(visuals.text, 'utf8'), /十二节月/));
    const [rule, witness] = layers[0].facts.signals[0];
    for (const file of [visuals.page, visuals.report, visuals.text]) {
      const content = fs.readFileSync(file, 'utf8');
      check('baziCli', () => assert.ok(content.includes(rule) && content.includes(witness) && content.includes('复核：')));
    }
    check('baziCli', () => assert.match(fs.readFileSync(visuals.report, 'utf8'), /原局与岁运/));
    check('baziCli', () => assert.match(fs.readFileSync(visuals.text, 'utf8'), /反证/));
    check('baziCli', () => assert.match(fs.readFileSync(visuals.life, 'utf8'), /八步大运/));
    check('baziCli', () => assert.match(fs.readFileSync(visuals.career, 'utf8'), /留意代价/));
    const natal = fs.readFileSync(visuals.natal, 'utf8');
    check('baziCli', () => assert.ok(natal.includes('四柱详盘') && !natal.includes('1991-02-18')));
    for (const file of [visuals.image, visuals.page]) {
      const content = fs.readFileSync(file, 'utf8');
      check('baziCli', () => assert.ok(content.includes(calculation.目标流年.干支)));
      check('baziCli', () => assert.ok(!content.includes('1991-02-18')));
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

function verifyPackageCharts() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'charts-'));
  const cli = path.join(ROOT, 'scripts/agent-install/cli.js');
  const personA = { ...LICHUN_SAMPLE, birthDate: '1991-02-18' };
  const personB = { ...personA, birthDate: '1993-07-22', gender: 'female' };
  const pair = { personA, personB, targetYear: TARGET_YEAR };
  const execute = (skill, input) => spawnSync(process.execPath, [cli, 'chart', '--skill', skill, '--out', skill], {
    input: JSON.stringify(input), encoding: 'utf8', cwd: tmp, timeout: 10000,
  });
  try {
    for (const [skill, category, input] of [['ziwei', 'ziwei', personA], ['love-marriage', 'domains', pair], ['wealth-career', 'domains', personA]]) {
      const incomplete = execute(skill, skill === 'love-marriage' ? { personA } : {});
      check(category, () => assert.equal(JSON.parse(incomplete.stdout).status, 'needs_input'));
      check(category, () => assert.ok(!fs.existsSync(path.join(tmp, skill))));
      const execution = execute(skill, input);
      check(category, () => assert.equal(execution.status, 0, execution.stderr));
      const report = JSON.parse(execution.stdout);
      if (skill === 'ziwei') {
        check(category, () => assert.equal(report.supplement.advanced.流年.年份, TARGET_YEAR));
        check(category, () => assert.equal(report.supplement.advanced.流年.四化.length, 4));
      } else if (skill === 'wealth-career') {
        check(category, () => assert.equal(path.basename(report.visuals.image), 'career.svg'));
        check(category, () => assert.match(fs.readFileSync(report.visuals.long, 'utf8'), /事业财运[\s\S]*十二节月/));
        check(category, () => assert.match(fs.readFileSync(report.visuals.text, 'utf8'), /不承诺收入/));
      } else {
        check(category, () => assert.equal(report.variants[0].compatibility.跨盘四柱.length, 16));
      }
      const { page, image, report: reading, text } = report.visuals;
      check(category, () => assert.match(fs.readFileSync(reading, 'utf8'), /打开交互盘/));
      check(category, () => assert.doesNotMatch(fs.readFileSync(text, 'utf8'), /1991-02-18|1993-07-22|undefined/));
      const html = fs.readFileSync(page, 'utf8'), svg = fs.readFileSync(image, 'utf8');
      check(category, () => assert.match(html, /id="share"/));
      check(category, () => assert.match(html, /Content-Security-Policy/));
      check(category, () => assert.equal(html.includes('id="historyCompare"'), skill !== 'love-marriage'));
      for (const file of [reading, text]) {
        check(category, () => assert.equal(fs.readFileSync(file, 'utf8').match(/白话摘要：/g)?.length, 1));
      }
      check(category, () => assert.equal(html.includes('id="historyImport"'), skill !== 'love-marriage'));
      check(category, () => assert.equal(html.includes('id="lifeTrend"'), skill === 'wealth-career'));
      check(category, () => assert.match(svg, /^<svg/));
      check(category, () => assert.doesNotMatch(svg, /<script/i));
      check(category, () => assert.doesNotMatch(html + svg, /1991-02-18|1993-07-22|utcOffsetMinutes/));
      check(category, () => assert.equal(execute(skill, input).status, 1));
    }
    check('core', () => assert.equal(execute('constructor', personA).status, 1));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

function verifyBaziCli() {
  verifyChartExport();
  const { buildReport } = require('../skills/bazi/lib/analyze');
  const fixtures = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/fixtures/celebrity-bazi.json'), 'utf8'));
  const person = fixtures.find(item => item.name === 'Steve Jobs');
  assert.ok(person, '名人 fixture 缺少 Steve Jobs');
  const input = {
    birthDate: person.birthDate,
    birthTime: person.birthTime,
    longitude: person.longitude,
    utcOffsetMinutes: person.utcOffsetMinutes,
    gender: 'male',
    targetYear: TARGET_YEAR,
  };
  const ready = runBaziCli(JSON.stringify(input));
  check('baziCli', () => assert.equal(ready.status, 0));
  const result = JSON.parse(ready.stdout);
  check('baziCli', () => assert.equal(result.status, 'ready'));
  check('baziCli', () => assert.equal(result.research.模式, 'research'));
  check('baziCli', () => assert.equal(result.research.一致性校验.status, 'passed'));
  check('baziCli', () => assert.deepEqual({
    年: result.calculation.四柱结果.年,
    月: result.calculation.四柱结果.月,
    日: result.calculation.四柱结果.日,
    时: result.calculation.四柱结果.时,
  }, person.expectedPillars));
  const overseas = runBaziCli(JSON.stringify(LICHUN_SAMPLE));
  check('baziCli', () => checkLichun(JSON.parse(overseas.stdout).calculation));
  const report = buildReport(result);
  check('baziCli', () => assert.equal(report.status, 'ready'));
  check('baziCli', () => assert.match(report.综合.算出, /四柱为/));

  const needsInput = runBaziCli(JSON.stringify({ birthDate: person.birthDate, targetYear: TARGET_YEAR }));
  check('baziCli', () => assert.equal(needsInput.status, 0));
  check('baziCli', () => assert.equal(JSON.parse(needsInput.stdout).status, 'needs_input'));

  const invalid = runBaziCli('{invalid json');
  check('baziCli', () => assert.notEqual(invalid.status, 0));
  check('baziCli', () => assert.deepEqual(Object.keys(JSON.parse(invalid.stderr)), ['status', 'error']));
}

function verifyDomains() {
  const { analyze: analyzeLove } = require('../skills/love-marriage/lib/analyze');
  const { analyze: analyzeWealth } = require('../skills/wealth-career/lib/analyze');
  const birth = {
    birthDate: '1955-02-24',
    birthTime: '19:15',
    longitude: -122.4194,
    utcOffsetMinutes: -480,
    gender: 'male',
    targetYear: 2026,
  };
  const boundaryBirth = {
    birthDate: '2000-01-01',
    birthTime: '23:30',
    longitude: 120,
    utcOffsetMinutes: 480,
    gender: 'male',
    targetYear: 2026,
    options: { dayBoundary: '23:00', useTrueSolar: true },
  };
  const chart = qimenInput();
  const invalidChart = qimenInput();
  invalidChart.九宫.pop();

  [analyzeLove, analyzeWealth].forEach(analyze => {
    check('domains', () => checkLichun(analyze(LICHUN_SAMPLE).bazi.calculation));
    const original = clone(birth);
    const plain = analyze(birth);
    check('domains', () => assert.equal(plain.status, 'ready'));
    check('domains', () => assert.equal(plain.qimenEnhancement.status, 'not_provided'));
    check('domains', () => assert.deepEqual(birth, original));

    const alternate = analyze(boundaryBirth);
    check('domains', () => assert.ok(alternate.bazi.alternateCalculation));

    const enhanced = analyze({ ...birth, qimen: chart });
    check('domains', () => assert.equal(enhanced.qimenEnhancement.status, 'ready'));

    const degraded = analyze({ ...birth, qimen: invalidChart });
    check('domains', () => assert.equal(degraded.qimenEnhancement.status, 'degraded'));
  });
}

function verifyQimen() {
  const { normalizeChart, summarizeErrors } = require('../skills/qimen/lib/chart');
  const valid = normalizeChart(qimenInput());
  check('qimen', () => assert.equal(valid.errors.length, 0));
  check('qimen', () => assert.equal(valid.chart.九宫.length, 9));

  const incomplete = qimenInput();
  incomplete.月令 = { status: 'uncertain', raw: '寅或卯' };
  incomplete.九宫.pop();
  const rejected = normalizeChart(incomplete);
  check('qimen', () => assert.ok(rejected.errors.some(error => error.code === 'palace_count')));
  check('qimen', () => assert.ok(rejected.errors.some(error => error.code === 'uncertain_value')));
  const feedback = summarizeErrors(rejected.errors);
  check('qimen', () => assert.equal(feedback.status, 'needs_input'));
  check('qimen', () => assert.ok(feedback.request.includes('一次性')));

  const selfStarted = qimenInput();
  selfStarted.来源 = { 类型: '自行起局', 名称: '未验证推算' };
  const refused = normalizeChart(selfStarted);
  check('qimen', () => assert.ok(refused.errors.some(error => error.path === '来源.类型')));
}

function verifyPalm() {
  const contract = require('../skills/palm/lib/contract');
  const missing = contract.validatePalmContract({ images: [] });
  check('palm', () => assert.equal(missing.status, 'needs_input'));
  check('palm', () => assert.equal(missing.reportValidated, false));

  const input = palmInput();
  const before = clone(input);
  const result = contract.validatePalmContract(input);
  check('palm', () => assert.equal(result.status, 'complete'));
  check('palm', () => assert.equal(result.review.status, 'complete'));
  check('palm', () => assert.equal(result.reportValidated, true));
  check('palm', () => assert.equal(result.renderedReport.observations.length, input.observations.length));
  check('palm', () => assert.ok(result.renderedReport.handComparison.pairs.length > 0));
  check('palm', () => assert.ok(result.renderedReport.observations.every(item => (
    !Object.prototype.hasOwnProperty.call(item, 'source')
    && !Object.prototype.hasOwnProperty.call(item, 'school')
  ))));
  check('palm', () => assert.equal(
    result.renderedReport.healthText,
    '健康内容只作体质倾向与精力状态提示，不构成医疗诊断；如有身体不适或疑虑，请及时就医。',
  ));
  check('palm', () => assert.equal(
    result.renderedReport.disclaimer,
    '本报告属于中国传统文化中的手相娱乐性观察，不把象征关系当作确定事实，不保证医疗、寿命、职业、关系或收益结果。现实决定应结合真实经历与相应专业意见。',
  ));
  check('palm', () => assert.doesNotMatch(
    JSON.stringify(result.renderedReport),
    /"(?:raw|source|school)":/,
  ));
  check('palm', () => assert.deepEqual(input, before));
  check('palm', () => assert.ok(isDeepFrozen(result)));
}

function verifyZiwei() {
  const script = path.join(ROOT, 'skills/ziwei/scripts/calculate.js');
  const execution = spawnSync(process.execPath, [script], {
    input: JSON.stringify({ birthDate: '2024-02-10', birthTime: '00:30', longitude: 120,
      utcOffsetMinutes: 480, gender: 'male', targetYear: TARGET_YEAR, options: { useTrueSolar: false } }),
    encoding: 'utf8', cwd: path.dirname(ROOT), timeout: 10_000,
  });
  check('ziwei', () => assert.equal(execution.status, 0));
  check('ziwei', () => assert.equal(execution.stderr, ''));
  const result = JSON.parse(execution.stdout);
  const chart = result.supplement.calculation;
  check('ziwei', () => assert.equal(result.status, 'ready'));
  check('ziwei', () => assert.deepEqual(chart.命身, { 命宫: '寅', 身宫: '寅', 命宫天干: '丙' }));
  check('ziwei', () => assert.equal(chart.五行局.name, '火六局'));
  check('ziwei', () => assert.equal(chart.宫位.length, 12));
  check('ziwei', () => assert.equal(chart.宫位.flatMap(p => p.星曜).filter(s => s.四化).length, 4));
  check('ziwei', () => assert.equal(chart.verification.status, 'passed'));
  check('ziwei', () => assert.equal(result.supplement.verification.status, 'passed'));
  check('ziwei', () => assert.equal(result.supplement.alternatives.length, 3));
  check('ziwei', () => assert.match(result.边界.join(''), /传统术数/));
}

function verifySafety() {
  const safety = require('../skills/_shared/safety');
  const love = require('../skills/love-marriage/lib/analyze');
  const wealth = require('../skills/wealth-career/lib/analyze');
  const qimen = require('../skills/qimen/lib/chart');

  check('safety', () => assert.ok(isDeepFrozen(safety.EVIDENCE_RULES)));
  check('safety', () => assert.ok(isDeepFrozen(safety.REDLINES)));
  check('safety', () => assert.ok(isDeepFrozen(love.REPORT_CONTRACT)));
  check('safety', () => assert.ok(isDeepFrozen(wealth.REPORT_CONTRACT)));
  check('safety', () => assert.ok(isDeepFrozen(qimen.REPORT_CONTRACT)));
  check('safety', () => assert.notStrictEqual(love.REPORT_CONTRACT.redlines, safety.REDLINES.婚恋));
  check('safety', () => assert.notStrictEqual(wealth.REPORT_CONTRACT.redlines, safety.REDLINES.财经));
}

function main() {
  verifyCore();
  verifyBaziCli();
  verifyPackageCharts();
  verifyDomains();
  verifyQimen();
  verifyPalm();
  verifySafety();
  verifyZiwei();
  const total = Object.values(checks).reduce((sum, count) => sum + count, 0);
  process.stdout.write(`${JSON.stringify({ status: 'ok', targetYear: TARGET_YEAR, total, checks })}\n`);
}

try {
  main();
} catch (error) {
  process.stderr.write(`${JSON.stringify({
    status: 'error',
    error: error instanceof Error ? error.message : String(error),
  })}\n`);
  process.exitCode = 1;
}
