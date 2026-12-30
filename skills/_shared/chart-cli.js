'use strict';
const debug = require('node:util').debuglog('xuanxue');
const { runJsonCli } = require('./json-cli');
const OUTPUT = Object.freeze({ chart: '--chart', deliver: '--deliver' });

function runChartCli(argv, analyze, writeChart) {
  return runJsonCli(input => {
    const [mode, directory] = argv;
    if (argv.length && (argv.length !== 2 || !Object.values(OUTPUT).includes(mode) ||
        !directory?.trim() || directory.startsWith('-'))) {
      throw new Error('使用 calculate.js [--chart|--deliver 新结果目录]，出生资料从 stdin 读取');
    }
    debug('chart: validating and calculating');
    const result = analyze(input);
    const { status, missing, questions } = result;
    debug('chart: status=%s export=%s', status, Boolean(mode));
    if (!mode) return result;
    const compact = mode === OUTPUT.deliver;
    if (status !== 'ready') return compact ? { status, missing, questions } : result;
    const visuals = writeChart(result, directory);
    debug('chart: wrote %d files', Object.keys(visuals).length);
    return compact ? { status, visuals } : { ...result, visuals };
  });
}
module.exports = { runChartCli, OUTPUT };
