#!/usr/bin/env node
'use strict';
const { runChartCli } = require('../../_shared/chart-cli');
const { analyze } = require('../lib/analyze');

function runBazi(argv) {
  return runChartCli(argv, analyze, (report, dir) => require('../lib/visuals').writeChart(report, dir));
}
if (require.main === module) runBazi(process.argv.slice(2));
module.exports = { runBazi };
