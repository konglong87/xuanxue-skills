#!/usr/bin/env node

'use strict';

const { OUTPUT } = require('../../skills/_shared/chart-cli');
const CHART_RUNNERS = Object.freeze({
  bazi: argv => require('../../skills/bazi/scripts/calculate').runBazi(argv),
  ziwei: argv => require('../../skills/ziwei/scripts/calculate').run(argv),
  'wealth-career': argv => require('../../skills/wealth-career/scripts/calculate').run(argv),
  'love-marriage': argv => require('../../skills/love-marriage/scripts/calculate').run(argv),
});
const CHART_USAGE = `<${Object.keys(OUTPUT).join('|')}> [--skill ${Object.keys(CHART_RUNNERS).join('|')}] --out <new-directory> [--pdf]`;
const HELP = `Usage: xuanxue-skills <command> [options]

Commands:
  ${CHART_USAGE}
             Both write private charts and reports. deliver returns only status and paths.
  install    Install the complete runtime bundle and link its six skills
  verify     Verify an existing installation
  uninstall  Remove links owned by this installer
  pdf       Export an existing report.html to PDF with local Chrome
  birth-window [--out <new-directory>] Compare possible birth times (Bazi + Ziwei)
  check-claims Recompute and verify structured facts for one Bazi chart
  cross-check Compare independent Bazi and Ziwei policies and evidence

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
  const pdf = args.at(-1) === '--pdf' ? [args.pop()] : [];
  const skill = args[0] === '--skill' ? args.splice(0, 2)[1] : 'bazi';
  if (!Object.hasOwn(CHART_RUNNERS, skill) || args.length !== 2 || args[0] !== '--out') {
    process.stderr.write(`Usage: xuanxue-skills ${CHART_USAGE} < input.json\n`);
    process.exitCode = 1;
  } else {
    CHART_RUNNERS[skill]([OUTPUT[process.argv[2]], args[1], ...pdf]);
  }
} else if (require.main === module && process.argv[2] === 'birth-window') {
  require('../../skills/_shared/window-cli').runWindow(process.argv.slice(3));
} else if (require.main === module && process.argv[2] === 'check-claims') {
  require('../../skills/bazi/scripts/check-claims').run(process.argv.slice(3));
} else if (require.main === module && process.argv[2] === 'cross-check') {
  require('./cross-check').run();
} else if (require.main === module && process.argv[2] === 'pdf') {
  require('../../skills/_shared/pdf-cli').runPdf(process.argv.slice(3));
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
