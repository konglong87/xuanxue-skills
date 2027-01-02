#!/usr/bin/env node
'use strict';
const { analyze } = require('../lib/analyze');
const { runChartCli } = require('../../_shared/chart-cli');

function run(argv) {
  if (argv?.[0] === '--birth-window') return require('../../_shared/window-cli').runWindow(argv.slice(1));
  return runChartCli(argv, analyze, (report, dir) => require('../lib/visuals').writeChart(report, dir));
}
if (require.main === module) run(process.argv.slice(2));
module.exports = { run };
