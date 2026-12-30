'use strict';
const path = require('node:path');
const { exportPdf } = require('./pdf-export');
const USAGE = '用法：xuanxue-skills pdf --input report.html --out report.pdf';
function parse(args) {
  const values = new Map();
  for (let i = 0; i < args.length; i += 2) {
    const key = args[i], value = args[i + 1];
    if (!['--input', '--out'].includes(key) || values.has(key) || !value?.trim() || value.startsWith('-')) throw new Error(USAGE);
    values.set(key, path.resolve(value));
  }
  if (values.size !== 2) throw new Error(USAGE);
  return { input: values.get('--input'), output: values.get('--out') };
}
async function runPdf(args) {
  try {
    const { input, output } = parse(args);
    console.log(JSON.stringify(await exportPdf(input, output)));
  } catch (error) {
    console.error(JSON.stringify({ status: 'error', error: error.code ? 'PDF 文件读写失败' : error.message }));
    process.exitCode = 1;
  }
}
if (require.main === module) runPdf(process.argv.slice(2));
module.exports = { parse, runPdf };
