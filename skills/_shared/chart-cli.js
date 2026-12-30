'use strict';
const debug = require('node:util').debuglog('xuanxue');
const { runJsonCli } = require('./json-cli');

function runChartCli(argv, analyze, writeChart) {
  return runJsonCli(input => {
    if (argv.length && (argv.length !== 2 || argv[0] !== '--chart' || !argv[1]?.trim() || argv[1].startsWith('-'))) {
      throw new Error('使用 calculate.js [--chart 新结果目录]，出生资料从 stdin 读取');
    }
    debug('chart: validating and calculating');
    const result = analyze(input);
    debug('chart: status=%s export=%s', result.status, Boolean(argv.length));
    if (result.status !== 'ready' || !argv.length) return result;
    const visuals = writeChart(result, argv[1]);
    debug('chart: wrote %d files', Object.keys(visuals).length);
    return { ...result, visuals };
  });
}
module.exports = { runChartCli };
