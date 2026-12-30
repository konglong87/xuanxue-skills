#!/usr/bin/env node

'use strict';

const { OUTPUT } = require('../../skills/_shared/chart-cli');
const CHART_RUNNERS = Object.freeze({
  bazi: argv => require('../../skills/bazi/scripts/calculate').runBazi(argv),
  ziwei: argv => require('../../skills/ziwei/scripts/calculate').run(argv),
  'wealth-career': argv => require('../../skills/wealth-career/scripts/calculate').run(argv),
  'love-marriage': argv => require('../../skills/love-marriage/scripts/calculate').run(argv),
});
const CHART_USAGE = `<${Object.keys(OUTPUT).join('|')}> [--skill ${Object.keys(CHART_RUNNERS).join('|')}] --out <new-directory>`;
const HELP = `Usage: xuanxue-skills <command> [options]

Commands:
  ${CHART_USAGE}
             Both write private charts and reports. deliver returns only status and paths.
  install    Install the complete runtime bundle and link its six skills
  verify     Verify an existing installation
  uninstall  Remove links owned by this installer
  pdf       Export an existing report.html to PDF with local Chrome

Run with Node.js 18 or newer.
`;

const path = require('path');
const { installSkills } = require('./install');
const { assertSupportedNode, parseCliArgs } = require('./paths');
const { uninstallSkills } = require('./uninstall');
const { verifyInstallation } = require('./verify');

function run(argv = process.argv.slice(2), environment = {}) {
  assertSupportedNode(environment.nodeVersion);
  const parsed = parseCliArgs(argv.length === 0 ? ['--help'] : argv);
  if (parsed.help) return { help: true };

  const options = {
    ...parsed,
    homeDir: environment.homeDir || process.env.HOME,
    projectDir: environment.projectDir || process.cwd(),
    sourceRoot: environment.sourceRoot || path.resolve(__dirname, '../..'),
    version: environment.version || require('../../package.json').version,
  };
  if (parsed.command === 'install') return installSkills(options);
  if (parsed.command === 'verify') return verifyInstallation(options);
  if (parsed.command === 'uninstall') return uninstallSkills(options);
  throw new Error(`未知命令: ${parsed.command}`);
}

if (require.main === module && Object.hasOwn(OUTPUT, process.argv[2])) {
  const args = process.argv.slice(3);
  const skill = args[0] === '--skill' ? args.splice(0, 2)[1] : 'bazi';
  if (!Object.hasOwn(CHART_RUNNERS, skill) || args.length !== 2 || args[0] !== '--out') {
    process.stderr.write(`Usage: xuanxue-skills ${CHART_USAGE} < input.json\n`);
    process.exitCode = 1;
  } else {
    CHART_RUNNERS[skill]([OUTPUT[process.argv[2]], args[1]]);
  }
} else if (require.main === module && process.argv[2] === 'pdf') {
  try {
    const { exportPdf } = require('../../skills/_shared/pdf-export');
    const args = process.argv.slice(3);
    const inputAt = args.indexOf('--input'), outAt = args.indexOf('--out');
    if (inputAt < 0 || outAt < 0 || !args[inputAt + 1] || !args[outAt + 1] || args.length !== 4) throw new Error('用法：xuanxue-skills pdf --input report.html --out report.pdf');
    process.stdout.write(`${JSON.stringify(exportPdf(args[inputAt + 1], args[outAt + 1]))}\n`);
  } catch (error) {
    process.stderr.write(`${JSON.stringify({ status: 'error', error: error.message })}\n`);
    process.exitCode = 1;
  }
} else if (require.main === module) {
  try {
    const result = run();
    if (result.help) process.stdout.write(HELP);
    else process.stdout.write(`${JSON.stringify(result)}\n`);
  } catch (error) {
    process.stderr.write(`${JSON.stringify({ status: 'error', error: error.message })}\n`);
    process.exitCode = 1;
  }
}

module.exports = { HELP, run };
