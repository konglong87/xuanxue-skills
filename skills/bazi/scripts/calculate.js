#!/usr/bin/env node
'use strict';
const { runJsonCli } = require('../../_shared/json-cli');
const { analyze } = require('../lib/analyze');

function runBazi(argv) {
  return runJsonCli(input => {
    if (argv.length && (argv.length !== 2 || argv[0] !== '--chart' || !argv[1]?.trim() || argv[1].startsWith('-'))) {
      throw new Error('使用 calculate.js [--chart 新结果目录]，出生资料从 stdin 读取');
    }
    const result = analyze(input);
    if (result.status !== 'ready' || !argv.length) return result;
    const { writeChart } = require('../lib/visuals');
    return { ...result, visuals: writeChart(result, argv[1]) };
  });
}
if (require.main === module) runBazi(process.argv.slice(2));
module.exports = { runBazi };
