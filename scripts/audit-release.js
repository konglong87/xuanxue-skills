#!/usr/bin/env node
'use strict';

const path = require('path');
const { execFileSync } = require('child_process');
const { isPrivatePath } = require('./release-policy');
const { PUBLISHED_SKILLS } = require('./agent-install/constants');
const REQUIRED_PACKAGE_FILES = Object.freeze([
  'LICENSE', 'VERSION', 'package.json', 'plugin.json', '.claude-plugin/marketplace.json',
  'vendor/lunar-javascript/LICENSE', 'vendor/lunar-javascript/README.md',
  'vendor/lunar-javascript/package.json', 'vendor/lunar-javascript/lunar.js',
  'core/index.js', 'core/calendar/index.js', 'core/ziwei/index.js',
  'scripts/agent-install/cli.js', 'scripts/agent-install/cross-check.js', 'skills/bazi/scripts/calculate.js', 'skills/ziwei/scripts/calculate.js',
  'skills/bazi/lib/visuals/trend.css', 'skills/_shared/history-editor.js',
  'core/calendar/birth-window.js', 'skills/_shared/birth-window.js', 'skills/_shared/window-cli.js',
  'skills/_shared/window-page.js', 'skills/_shared/window.css', 'skills/_shared/chart-share.js',
  'skills/_shared/evidence-guide.js', 'skills/bazi/lib/evidence.js', 'skills/bazi/scripts/check-claims.js',
  'core/calendar/term-risk.js', 'skills/_shared/reading-summary.js',
  'core/calendar/flow-calendar.js', 'skills/_shared/history-view.js', 'skills/_shared/history.css',
  'skills/bazi/lib/visuals/months.js', 'skills/bazi/lib/visuals/long-poster.js', 'skills/bazi/lib/visuals/history.js',
  'core/calendar/solar-equation.js', 'skills/_shared/json-cli.js', 'skills/_shared/qimen-report.js',
  'skills/_shared/chart-cli.js', 'skills/_shared/chart-export.js', 'skills/_shared/chart-files.js', 'skills/love-marriage/scripts/calculate.js',
  'skills/_shared/chart-page.js', 'skills/_shared/history-check.js', 'skills/_shared/cross-system.js', 'skills/_shared/reading-page.js', 'skills/_shared/reading.css', 'skills/_shared/report-format.js',
  'skills/_shared/career.js', 'skills/_shared/plain-language.js', 'skills/_shared/pdf-export.js', 'skills/_shared/pdf-cli.js',
  'skills/love-marriage/lib/interaction.js', 'skills/wealth-career/scripts/calculate.js', 'skills/wealth-career/lib/reading.js',
  'skills/bazi/lib/visuals/timeline.js', 'skills/bazi/lib/visuals/atlas.js',
  'core/ganzhi/interpretation.js', 'skills/bazi/lib/layer-guide.js',
  'core/ganzhi/layers.js', 'skills/bazi/lib/layers.js',
  ...['bazi', 'ziwei', 'love-marriage'].map(skill => `skills/${skill}/lib/reading.js`),
  'core/ganzhi/structure.js', 'core/ganzhi/structure-usage.js', 'core/ganzhi/compatibility.js',
  'core/ziwei/advanced.js', 'core/ziwei/advanced-brightness.js', 'skills/ziwei/lib/annual.js', 'skills/ziwei/lib/insight.js',
  'skills/bazi/lib/structure.js', 'skills/love-marriage/lib/pair.js', 'skills/love-marriage/lib/visuals/art.js',
  'skills/bazi/lib/visuals/natal.js', 'skills/bazi/lib/visuals/mountains.jpg',
  ...['bazi', 'ziwei', 'love-marriage'].flatMap(skill =>
    ['index.js', 'model.js', 'page.js', 'poster.js', 'viewer.js', 'viewer.css']
      .map(file => `skills/${skill}/lib/visuals/${file}`)),
  ...PUBLISHED_SKILLS.map(skill => `skills/${skill}/SKILL.md`),
]);
const PACKAGE_ROOTS = Object.freeze(['core', 'skills', 'vendor', '.claude-plugin']);
const PACKAGE_TOP_FILES = Object.freeze(['package.json', 'LICENSE', 'VERSION', 'README.md', 'README_EN.md', 'plugin.json']);
function allowedPackageFile(file) {
  if (typeof file !== 'string' || !file || file.includes('\\') || path.posix.isAbsolute(file)
    || file.split('/').includes('..') || isPrivatePath(file)) return false;
  if (file.split('/').some(part => part === '__tests__' || part === 'tests')) return false;
  return PACKAGE_TOP_FILES.includes(file) || PACKAGE_ROOTS.includes(file.split('/')[0])
    || file.startsWith('scripts/agent-install/') || file === 'docs/CONTENT-POLICY.md' || file === 'docs/RELEASE-AUDIT.md';
}
function validatePackageFiles(files) {
  if (!Array.isArray(files)) throw new Error('打包文件列表无效');
  const rejected = files.filter(file => !allowedPackageFile(file));
  const missing = REQUIRED_PACKAGE_FILES.filter(file => !files.includes(file));
  if (rejected.length || missing.length) {
    throw new Error(`发布校验失败：${rejected.length} 个越界路径，${missing.length} 个必需文件缺失`);
  }
  return { status: 'passed', files: files.length, requiredFiles: REQUIRED_PACKAGE_FILES.length };
}
function auditPackage(root = path.resolve(__dirname, '..')) {
  const command = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  const output = execFileSync(command, ['pack', '--dry-run', '--json', '--ignore-scripts'], {
    cwd: root, encoding: 'utf8', timeout: 30_000, maxBuffer: 4 * 1024 * 1024,
  });
  const packages = JSON.parse(output);
  if (!Array.isArray(packages) || packages.length !== 1 || !Array.isArray(packages[0].files)) {
    throw new Error('npm未返回预期的打包列表');
  }
  return validatePackageFiles(packages[0].files.map(file => file.path));
}
if (require.main === module) {
  try { process.stdout.write(`${JSON.stringify(auditPackage())}\n`); }
  catch (error) { process.stderr.write(`${JSON.stringify({ status: 'error', error: error.message })}\n`); process.exitCode = 1; }
}
module.exports = { REQUIRED_PACKAGE_FILES, allowedPackageFile, validatePackageFiles, auditPackage };
