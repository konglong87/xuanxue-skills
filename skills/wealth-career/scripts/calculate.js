#!/usr/bin/env node
'use strict';
const { runChartCli } = require('../../_shared/chart-cli');
const { analyze } = require('../lib/analyze');

function run(argv) {
  return runChartCli(argv, analyze, (result, dir) => {
    const { writeChart } = require('../../bazi/lib/visuals');
    const { sections } = require('../lib/reading');
    return writeChart(result.bazi, dir, { careerSections: sections(result) });
  });
}
if (require.main === module) run(process.argv.slice(2));
module.exports = { run };
