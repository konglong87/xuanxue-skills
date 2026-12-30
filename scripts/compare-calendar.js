'use strict';

// 开发期对标。只有显式调用 CLI 才取候选包，Jest 和技能入口均不联网。
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { JIE12 } = require('../core/calendar/jieqi');
const vendor = require('../vendor/lunar-javascript');
const metadata = require('../vendor/lunar-javascript/package.json');

const START = 1900;
const END = 2100;
const DAY_MS = 86_400_000;
const BASELINE = '1.7.7';
const CANDIDATE = '1.8.3';
const PACKAGE = 'lunar-javascript';
const TARBALL = `https://registry.npmjs.org/${PACKAGE}/-/${PACKAGE}-${CANDIDATE}.tgz`;
const INTEGRITY = 'sha512-VyVp9uL72V/+SJQugr9NgMfGBNmYTULjvtw6pWWy4evffFAofWBhQlQiPgrP8ZFI8DVE4zi9IhEyg2isvwyMOg==';

// 香港天文台逐年对照表中的少量日期事实，出处及选点理由见 docs/CALENDAR-COMPARISON.md。
const HKO_DATES = [
  ['1901-02-19', '1901/1/1'], ['1950-02-17', '1950/1/1'], ['2000-02-29', '2000/1/25'],
  ['2033-11-22', '2033/11/1'], ['2033-12-22', '2033/-11/1'],
  ['2057-09-27', '2057/8/29'], ['2057-09-28', '2057/9/1'], ['2057-09-29', '2057/9/2'],
  ['2057-10-27', '2057/9/30'], ['2057-10-28', '2057/10/1'],
  ['2089-09-04', '2089/8/1'], ['2097-08-07', '2097/7/1'], ['2100-12-31', '2100/12/1'],
];
const HKO_TERMS = [
  ['1901/立春', '1901-02-04'], ['1950/夏至', '1950-06-22'], ['2000/清明', '2000-04-04'],
  ['2021/冬至', '2021-12-21'], ['2033/冬至', '2033-12-21'], ['2051/春分', '2051-03-20'],
  ['2083/立春', '2083-02-03'], ['2084/春分', '2084-03-19'], ['2100/冬至', '2100-12-22'],
];
// 分钟表不提供秒。偏移仅相对于所列分钟的 :00，不断言天文秒误差。
const HKO_MINUTES = [
  ['2024/立春', '2024-02-04 16:27'], ['2024/春分', '2024-03-20 11:06'],
  ['2024/夏至', '2024-06-21 04:51'], ['2024/秋分', '2024-09-22 20:44'],
  ['2024/冬至', '2024-12-21 17:21'],
];

function loadCandidate(bytes) {
  const integrity = `sha512-${createHash('sha512').update(bytes).digest('base64')}`;
  assert.equal(integrity, INTEGRITY, `候选包 SHA-512 不符：${integrity}`);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'calendar-comparison-'));
  try {
    execFileSync('tar', ['-xzf', '-', 'package/index.js', 'package/lunar.js', 'package/package.json', 'package/LICENSE'],
      { cwd: dir, input: bytes, timeout: 15_000, env: { ...process.env, LC_ALL: 'C' } });
    const root = path.join(dir, 'package');
    const pkg = require(path.join(root, 'package.json'));
    assert.equal(pkg.name, PACKAGE);
    assert.equal(pkg.version, CANDIDATE);
    assert.equal(pkg.license, 'MIT');
    assert.deepEqual(Object.keys(pkg.dependencies || {}), []);
    return require(path.join(root, 'index.js'));
  } finally {
    // 两个固定版本均在 require 时同步载入，无须在长扫描期间保留文件。
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

async function candidateBytes(args) {
  if (args.length === 2 && args[0] === '--tarball') return fs.readFileSync(args[1]);
  assert.equal(args.length, 0, '用法：node scripts/compare-calendar.js [--tarball 文件.tgz]');
  const response = await fetch(TARBALL, { signal: AbortSignal.timeout(30_000) });
  if (!response.ok) throw new Error(`${TARBALL}: HTTP ${response.status}`);
  return Buffer.from(await response.arrayBuffer());
}

function readTerms(api, year, terms) {
  // 同 core/calendar/jieqi：取一次年中表，丢掉相邻年。当前年冬至的键为 DONG_ZHI。
  const table = api.Solar.fromYmd(year, 7, 1).getLunar().getJieQiTable();
  const missing = new Set(vendor.LunarUtil.JIE_QI);
  assert.equal(missing.size, 24);
  for (const [raw, solar] of Object.entries(table)) {
    if (solar.getYear() !== year) continue;
    const name = raw === 'DONG_ZHI' ? '冬至' : raw;
    assert(missing.delete(name), `${year} 节气未知或重复：${name}`);
    const text = solar.toYmdHms();
    assert.match(text, /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
    termSeconds(text); // 即使两边都返回无效值也不能算相等
    terms.set(`${year}/${name}`, text);
  }
  assert(!missing.size, `${year} 缺少节气：${[...missing]}`);
}

function toLunar(api, year, month, day) {
  const lunar = api.Solar.fromYmd(year, month, day).getLunar();
  return `${lunar.getYear()}/${lunar.getMonth()}/${lunar.getDay()}`;
}

function toSolar(api, year, month, day) {
  return api.Lunar.fromYmd(year, month, day).getSolar().toYmd();
}

function readLunarYear(api, year, scan) {
  const months = api.LunarYear.fromYear(year).getMonthsInYear();
  const regular = new Set();
  for (const month of months) {
    const number = month.getMonth(); // 上游用负数区分闰月
    const days = month.getDayCount();
    assert(month.getYear() === year && [29, 30].includes(days)
      && Number.isInteger(number) && number !== 0 && Math.abs(number) <= 12, `${year}/${number} 月表异常`);
    if (number < 0) scan.leapMonths++;
    else regular.add(number);
    for (let day = 1; day <= days; day++) {
      const key = `${year}/${number}/${day}`;
      assert(!scan.lunar.has(key), `重复农历日期：${key}`);
      scan.lunar.set(key, toSolar(api, year, number, day));
    }
  }
  assert(regular.size === 12 && months.length <= 13, `${year} 农历月份缺失或多余`);
}

// 复用另一向已经实调过的结果，只补算年界之外的回程；域内缺键不可补算掩盖。
function checkRoundTrips(forward, reverse, outsideYear, convert, errors) {
  for (const [input, output] of forward) {
    const actual = Number(output.slice(0, 4)) === outsideYear ? convert(output) : reverse.get(output);
    if (actual !== input) errors.push({ input, output, actual: actual ?? null });
  }
}

function scanCalendar(api, start = START, end = END) {
  assert(Number.isInteger(start) && Number.isInteger(end) && START <= start && start <= end && end <= END,
    `年份范围无效：${start}–${end}`);
  const scan = { solar: new Map(), lunar: new Map(), terms: new Map(), leapMonths: 0, roundTripErrors: [] };
  for (let year = start; year <= end; year++) {
    readTerms(api, year, scan.terms);
    const stop = Date.UTC(year + 1, 0, 1);
    for (let ms = Date.UTC(year, 0, 1); ms < stop; ms += DAY_MS) {
      const date = new Date(ms);
      scan.solar.set(date.toISOString().slice(0, 10), toLunar(api, year, date.getUTCMonth() + 1, date.getUTCDate()));
    }
    readLunarYear(api, year, scan);
  }
  checkRoundTrips(scan.solar, scan.lunar, start - 1, s => toSolar(api, ...s.split('/').map(Number)), scan.roundTripErrors);
  checkRoundTrips(scan.lunar, scan.solar, end + 1, s => toLunar(api, ...s.split('-').map(Number)), scan.roundTripErrors);
  return scan;
}

function compareMaps(left, right) {
  const keys = new Set([...left.keys(), ...right.keys()]);
  const differences = [];
  for (const key of keys) {
    const baseline = left.get(key) ?? null;
    const candidate = right.get(key) ?? null;
    if (baseline !== candidate) differences.push({ key, baseline, candidate });
  }
  return { compared: keys.size, onlyBaseline: keys.size - right.size, onlyCandidate: keys.size - left.size,
    count: differences.length, differences };
}

function termSeconds(text) {
  const timestamp = Date.parse(`${text.replace(' ', 'T')}+08:00`);
  assert(Number.isFinite(timestamp), `无效节气时刻：${text}`);
  return timestamp / 1000;
}

function compareCalendars(left, right) {
  const terms = compareMaps(left.terms, right.terms);
  assert(!terms.onlyBaseline && !terms.onlyCandidate, '两版节气键不匹配');
  let maxAbsSeconds = 0, dateChanges = 0, minuteChanges = 0, jieChanges = 0;
  for (const item of terms.differences) {
    const { key, baseline, candidate } = item;
    item.seconds = termSeconds(candidate) - termSeconds(baseline);
    maxAbsSeconds = Math.max(maxAbsSeconds, Math.abs(item.seconds));
    if (baseline.slice(0, 10) !== candidate.slice(0, 10)) dateChanges++;
    if (baseline.slice(0, 16) !== candidate.slice(0, 16)) minuteChanges++;
    if (JIE12.includes(key.split('/')[1])) jieChanges++;
  }
  return {
    solar: compareMaps(left.solar, right.solar), lunar: compareMaps(left.lunar, right.lunar),
    terms: { ...terms, maxAbsSeconds, dateChanges, minuteChanges, jieChanges },
  };
}

function score(samples, lookup) {
  const differences = [];
  let missing = 0;
  for (const [key, expected] of samples) {
    const actual = lookup(key) ?? null;
    if (actual === null) missing++;
    if (actual !== expected) differences.push({ key, expected, actual });
  }
  return { total: samples.length, matches: samples.length - differences.length, missing, differences };
}

function checkSamples(scan) {
  return {
    solar: score(HKO_DATES, key => scan.solar.get(key)),
    lunar: score(HKO_DATES.map(([date, lunar]) => [lunar, date]), key => scan.lunar.get(key)),
    terms: score(HKO_TERMS, key => scan.terms.get(key)?.slice(0, 10)),
    minuteOffsets: HKO_MINUTES.map(([key, minute]) => {
      const actual = scan.terms.get(key) ?? null;
      const seconds = actual === null ? null : termSeconds(actual) - termSeconds(`${minute}:00`);
      return { key, minute, actual, seconds };
    }),
  };
}

// 上游变更涉及非法日与儒略日舍入；两例仅展示 API 行为差异，不混入合法全日统计。
function probeBoundaries({ Solar }) {
  const februaryStartJD = 2460341.5; // 2024-02-01 00:00:00
  function observe(read) {
    try {
      return { value: read().toYmdHms() };
    } catch (error) {
      return { error: error.message };
    }
  }
  return {
    invalidLeapDay: observe(() => Solar.fromYmd(1900, 2, 29)),
    monthEndCarry: observe(() => Solar.fromJulianDay(februaryStartJD - 250 / DAY_MS)),
  };
}

function summarize(version, api, scan) {
  return { version, solarDays: scan.solar.size, lunarDays: scan.lunar.size, leapMonths: scan.leapMonths,
    terms: scan.terms.size, roundTripErrors: scan.roundTripErrors, hko: checkSamples(scan),
    probes: probeBoundaries(api) };
}

async function main() {
  assert.equal(metadata.name, PACKAGE);
  assert.equal(metadata.version, BASELINE);
  console.error(`[calendar] 校验 ${PACKAGE}@${CANDIDATE}`);
  const api = loadCandidate(await candidateBytes(process.argv.slice(2)));
  console.error(`[calendar] ${START}–${END} 扫描内联 ${BASELINE}`);
  const left = scanCalendar(vendor);
  console.error(`[calendar] ${START}–${END} 扫描候选 ${CANDIDATE}`);
  const right = scanCalendar(api);
  console.error('[calendar] 比较双向映射、节气时刻及独立历表抽样');
  const report = {
    start: START, end: END, integrity: INTEGRITY,
    baseline: summarize(BASELINE, vendor, left), candidate: summarize(CANDIDATE, api, right),
    comparison: compareCalendars(left, right),
  };
  console.log(JSON.stringify(report, null, 2));
  if (left.roundTripErrors.length || right.roundTripErrors.length) process.exitCode = 1;
}

module.exports = { scanCalendar, compareCalendars, checkSamples, loadCandidate, probeBoundaries };
if (require.main === module) main().catch(error => {
  console.error('[calendar]', error);
  process.exitCode = 1;
});
