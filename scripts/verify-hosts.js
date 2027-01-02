#!/usr/bin/env node
'use strict';

// Always use throwaway roots. No host configuration, login or model prompt is required.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { TARGETS, SCOPES, PUBLISHED_SKILLS, ZIWEI_PROBE_INPUT } = require('./agent-install/constants');
const { resolveSkillsRoot } = require('./agent-install/paths');
const { OUTPUT } = require('../skills/_shared/chart-cli');
const { discover, HOSTS } = require('./host-discovery');
const { version } = require('../package.json');
const CLI = require.resolve('./agent-install/cli');
const SAMPLE = { ...ZIWEI_PROBE_INPUT, targetYear: 2045 };
const CHARTS = ['bazi', 'ziwei'];

function checkWindow(run, entry, out) {
  const { birthTime, ...birth } = ZIWEI_PROBE_INPUT;
  const input = { ...birth, birthTimeRange: { start: birthTime, end: '01:30' } };
  const receipt = run([entry, '--birth-window', '--out', out], JSON.stringify(input));
  assert.equal(receipt.status, 'ready');
  assert.equal(receipt.count, 2);
  for (const file of [receipt.visuals.page, receipt.visuals.image]) {
    assert.equal(path.dirname(file), out);
    const content = fs.readFileSync(file, 'utf8');
    assert.match(content, /01:00:00/);
    assert.doesNotMatch(content, /<script|utcOffsetMinutes|undefined/);
  }
}

function checkEvidence(run, entry) {
  const claim = { id: 'main:23:00:calculation.四柱结果.年', source: 'calculation.四柱结果', field: '年', value: '甲辰' };
  const verify = value => run([entry], JSON.stringify({ birth: SAMPLE, claims: [{ ...claim, value }] }));
  assert.equal(verify(claim.value).status, 'verified');
  assert.throws(() => verify('癸卯'), error => error.status === 1 && JSON.parse(error.stderr).status === 'error');
}

function checkChart(run, skills, skill, out) {
  const entry = path.join(skills, skill, 'scripts', 'calculate.js');
  const { status, visuals } = run([entry, OUTPUT.deliver, out], JSON.stringify(SAMPLE));
  assert.equal(status, 'ready');
  for (const file of Object.values(visuals)) {
    assert.equal(path.dirname(file), out);
    assert.ok(fs.statSync(file).size > 0);
    if (file.endsWith('.svg')) {
      const svg = fs.readFileSync(file, 'utf8');
      assert.match(svg, /^<svg/);
      assert.ok(!svg.includes(SAMPLE.birthDate));
      assert.doesNotMatch(svg, /<script|utcOffsetMinutes|historyEditor|undefined/);
    }
  }
  const html = fs.readFileSync(visuals.page, 'utf8');
  assert.match(html, /id="historyEditor"/);
  assert.match(html, /id="share"/);
  checkWindow(run, entry, `${out}-window`);
  if (skill === 'bazi') {
    assert.match(fs.readFileSync(visuals.report, 'utf8'), /查看依据/);
    checkEvidence(run, path.join(skills, skill, 'scripts', 'check-claims.js'));
    assert.match(html, /id="lifeTrend"/);
    assert.match(fs.readFileSync(visuals.life, 'utf8'), /十年趋势/);
  }
}

async function checkInstallation(target, scope, withDiscovery) {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'xuanxue-host-')));
  const homeDir = path.join(root, 'home'), projectDir = path.join(root, 'project');
  const env = { HOME: homeDir, USERPROFILE: homeDir, PATH: process.env.PATH, UV_THREADPOOL_SIZE: '1' };
  const run = (args, input = '') => JSON.parse(execFileSync(process.execPath, args,
    { cwd: projectDir, env, input, stdio: 'pipe', encoding: 'utf8', timeout: 30000 }));
  const cli = command => run([CLI, command, '--agent', target, '--scope', scope]);
  const links = resolveSkillsRoot({ target, scope, homeDir, projectDir });
  const result = { target, scope, version, discovery: 'not-run', modelInvocation: 'not-run' };
  try {
    fs.mkdirSync(homeDir);
    fs.mkdirSync(projectDir);
    cli('install');
    const verified = cli('verify');
    assert.equal(verified.version, version);
    assert.equal(verified.linkCount, PUBLISHED_SKILLS.length);
    assert.equal(verified.probe.status, 'ready');
    assert.equal(verified.ziweiProbe.status, 'ready');
    result.links = verified.linkCount;
    for (const skill of CHARTS) checkChart(run, links, skill, path.join(root, skill));
    result.directCharts = CHARTS;
    result.birthWindow = CHARTS;
    result.baziClaims = 'valid-and-invalid-passed';
    if (withDiscovery && scope === 'project' && HOSTS.includes(target)) {
      result.discovery = await discover(target, env, projectDir);
    }
    assert.equal(cli('uninstall').removedLinks, PUBLISHED_SKILLS.length);
    for (const skill of PUBLISHED_SKILLS) assert.equal(fs.lstatSync(path.join(links, skill), { throwIfNoEntry: false }), undefined);
    return { ...result, lifecycle: 'passed' };
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
}

async function main(args) {
  const withDiscovery = args.includes('--discover');
  const targets = args.filter(arg => arg !== '--discover');
  if (targets.some(id => !TARGETS.includes(id))) throw new Error(`Unknown target; use ${TARGETS.join(', ')}`);
  const results = [];
  for (const target of targets.length ? new Set(targets) : TARGETS) {
    for (const scope of SCOPES) {
      console.error(`[${target}/${scope}] install → verify → charts + windows + claims → uninstall`);
      const result = await checkInstallation(target, scope, withDiscovery);
      if (result.discovery === 'blocked') process.exitCode = 1;
      results.push(result);
    }
  }
  console.log(JSON.stringify(results, null, 2));
}
if (require.main === module) main(process.argv.slice(2)).catch(error => { console.error(error.message); process.exitCode = 1; });
