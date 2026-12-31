'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const cli = require.resolve('../scripts/agent-install/cli');
const birth = { birthDate:'1991-02-18', birthTime:'09:30', gender:'male', longitude:120.12345, utcOffsetMinutes:480, targetYear:2026 };
const pair = { personA: birth, personB: { ...birth, birthDate:'1993-07-22', gender:'female' } };
let dir;
beforeEach(() => { dir = fs.mkdtempSync(path.join(os.tmpdir(), 'xs-deliver-')); });
afterEach(() => fs.rmSync(dir, { recursive:true, force:true }));
const run = (skill, input) => spawnSync(process.execPath,[cli,'deliver','--skill',skill,'--out','图 文'],{
  cwd:dir,input:JSON.stringify(input),encoding:'utf8',timeout:10000,
});

test.each([['bazi',birth,'三合'],['ziwei',birth,'四化'],['wealth-career',birth,'专题范围'],['love-marriage',pair,'日柱']])('%s delivers one verified report with no raw input', (skill,input,needle) => {
  const out = run(skill,input);
  expect(out.stderr).toBe('');
  expect(out.status).toBe(0);
  const { status, visuals } = JSON.parse(out.stdout);
  expect(status).toBe('ready');
  expect(fs.readFileSync(visuals.page,'utf8')).toContain('href="report.html"');
  const html = fs.readFileSync(visuals.report,'utf8');
  expect(html).toContain(Buffer.from(fs.readFileSync(visuals.image)).toString('base64'));
  expect(html).toContain('href="index.html"');
  expect(html).toContain('@media print');
  expect(html).not.toMatch(/<script|https?:\/\/|undefined|\[object Object\]/i);
  const md = fs.readFileSync(visuals.text,'utf8');
  for (const text of [html,md]) {
    expect(text).toContain('2026');
    expect(text).toContain('这一年怎么看');
    expect(text).toContain(`岁序 v${require('../package.json').version}`);
    expect(text).toContain('换日');
    expect(text).toContain(needle);
    expect(text).toContain('传统术数');
  }
  expect(out.stdout + html + md).not.toMatch(/1991-02-18|1993-07-22|09:30|120\.12345|utcOffsetMinutes/);
  expect(run(skill,input).status).toBe(1);
});
test('incomplete request stays private and produces no directory', () => {
  const res = run('bazi', { birthDate:birth.birthDate });
  expect(JSON.parse(res.stdout)).toMatchObject({ status:'needs_input', questions:expect.any(Array) });
  expect(res.stdout).not.toContain(birth.birthDate);
  expect(fs.readdirSync(dir)).toEqual([]);
});

test('optional PDF degrades explicitly without dropping the rest of the delivery', () => {
  const res = spawnSync(process.execPath,[cli,'deliver','--out','no-browser','--pdf'],{
    cwd:dir, input:JSON.stringify(birth), encoding:'utf8',timeout:10000,
    env:{...process.env, XUANXUE_CHROME_PATH:path.join(dir,'missing-browser')},
  });
  expect(res.status).toBe(0);
  const receipt = JSON.parse(res.stdout);
  expect(receipt).toMatchObject({status:'ready',pdf:{status:'unsupported'}});
  expect(receipt.visuals.pdf).toBeUndefined();
  expect(Object.values(receipt.visuals).every(file => fs.existsSync(file))).toBe(true);
});

test('optional history checks appear as structured user markings and preserve privacy', () => {
  const result = { ...birth, history: { checks: [{ year: 2020, domain: 'career', assessment: 'mixed' }] } };
  const out = run('bazi', result);
  expect(out.status).toBe(0);
  const { visuals } = JSON.parse(out.stdout);
  const html = fs.readFileSync(visuals.report, 'utf8');
  expect(html).toContain('历史经历回溯 · 用户自标记');
  expect(html).toContain('2020 · career · mixed');
  expect(html).not.toContain('note');
});
