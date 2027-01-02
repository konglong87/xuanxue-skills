'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { analyze } = require('../lib/analyze');
const { writeChart } = require('../lib/visuals');

const personA = {
  birthDate: '2000-01-01', birthTime: '23:30', gender: 'male', timeZone: 'Asia/Shanghai',
  longitude: 120.012345, utcOffsetMinutes: 480, latitude: 31.45678,
};
const personB = { ...personA, birthDate: '1997-04-21', birthTime: '23:36', gender: 'female' };
const result = analyze({ personA, personB, targetYear: 2026 });
let root;
let dir;
beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'love-pair-'));
  dir = path.join(root, '双人图');
});
afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

test('写入离线图页，脚本和样式哈希匹配，所有视图仅含展示字段', () => {
  const paths = writeChart({ ...result, input: { personA, personB, note: '个人隐私标记' } }, dir);
  expect(paths).toEqual({ page: path.join(dir, 'index.html'), image: path.join(dir, 'pair.svg'),
    report: path.join(dir, 'report.html'), text: path.join(dir, 'report.md') });
  const html = fs.readFileSync(paths.page, 'utf8');
  const svg = fs.readFileSync(paths.image, 'utf8');
  expect(html).toContain("default-src 'none'");
  expect(html).not.toMatch(/unsafe-inline|unsafe-eval|<script[^>]+src=|https?:\/\/(?!www.w3.org)/i);
  for (const tag of ['script', 'style']) {
    const code = html.split(`<${tag}>`)[1].split(`</${tag}>`)[0];
    const digest = createHash('sha256').update(code).digest('base64');
    expect(html).toContain(`${tag}-src 'sha256-${digest}'`);
  }
  expect(html.match(/<article /g)).toHaveLength(4);
  expect(html.match(/<template>/g)).toHaveLength(4);
  expect(html).toContain('互动判读');
  expect(html).toContain('16 组柱位互动');
  expect(html).toContain('支持面');
  expect(html).toContain('冲突面');
  expect(html).toContain('查看依据路径');
  expect(html).toContain('compatibility.跨盘四柱[0].天干五合.成立');
  expect(html).toContain('compatibility.跨盘四柱[0].地支关系');
  expect(html).not.toMatch(/跨盘四柱\[\d+\]\.关系|· (?:true|false)</);
  for (const file of [paths.report, paths.text]) {
    const text = fs.readFileSync(file, 'utf8');
    expect(text).toContain('合盘：');
    expect(text).toContain('十神互看：');
    expect(text).not.toContain('月令：');
    expect(text).toContain('甲方看乙方日主');
    expect(text).toContain('乙方看甲方日主');
    expect(text).not.toMatch(/甲方看甲方|乙方看乙方|[。？！；]{2}|\[object Object\]/);
  }
  expect(html).not.toMatch(/甲方看甲方|乙方看乙方|[。？！；]{2}|\[object Object\]/);
  expect(html).toContain('image/png');
  expect(html).toContain('id="save"');
  expect(html).toContain('id="share"');
  expect(html).toContain('不含个人命盘，不上传');
  expect(html).toContain('相听相伴');
  expect(html).toContain('戊午');
  expect(svg).toContain('己土日主');
  expect(svg).toContain('甲木日主');
  expect(svg).not.toMatch(/<script|<foreignObject|\son\w+=|href=|戊土日主|癸水日主/i);
  for (const content of [svg, html]) {
    expect(content).not.toMatch(/个人隐私标记|birthDate|birthTime|longitude|utcOffsetMinutes|gender|latitude|timeZone|匹配分|命中注定/);
    for (const value of [personA.birthDate, personB.birthDate, personA.birthTime, personB.birthTime,
      personA.timeZone, personA.longitude, personA.latitude]) expect(content).not.toContain(String(value));
  }
  expect(() => writeChart(result, dir)).toThrow(/已存在/);
});

test('拒绝单盘、补录、校验失败和不完整换日组合，验证在落盘之前', () => {
  const bad = JSON.parse(JSON.stringify(result));
  bad.analysisContext.一致性校验.personB = 'failed';
  for (const value of [analyze(personA), analyze({ personA }), bad, { ...result, variants: result.variants.slice(0, 2) }]) {
    expect(() => writeChart(value, dir)).toThrow(/双人合盘|组合不完整/);
    expect(fs.existsSync(dir)).toBe(false);
  }
});
