'use strict';
const path = require('node:path');
const debug = require('node:util').debuglog('xuanxue');
const { runJsonCli } = require('./json-cli');
const OUTPUT = Object.freeze({ chart: '--chart', deliver: '--deliver' });

function runChartCli(argv, analyze, writeChart) {
  return runJsonCli(async input => {
    const [mode, directory] = argv;
    const pdf = argv.length === 3 && argv[2] === '--pdf';
    if (argv.length && ((!pdf && argv.length !== 2) || !Object.values(OUTPUT).includes(mode) ||
        !directory?.trim() || directory.startsWith('-'))) {
      throw new Error('使用 calculate.js [--chart|--deliver 新结果目录 [--pdf]]，出生资料从 stdin 读取');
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
    const receipt = compact ? { status, visuals } : { ...result, visuals };
    if (pdf) {
      const { exportPdf } = require('./pdf-export');
      const output = path.join(path.dirname(visuals.report), 'report.pdf');
      try {
        receipt.pdf = await exportPdf(visuals.report, output);
        if (receipt.pdf.status === 'ready') visuals.pdf = receipt.pdf.path;
      } catch {
        receipt.pdf = { status: 'error', reason: 'PDF 导出失败，其他文件已保留，请打开 report.html 手动打印。' };
      }
      debug('chart: pdf status=%s', receipt.pdf.status);
    }
    return receipt;
  });
}
module.exports = { runChartCli, OUTPUT };
