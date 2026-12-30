#!/usr/bin/env node
'use strict';
const { exportPdf } = require('../skills/_shared/pdf-export');
function parse(args) {
  const values = {};
  for (let i = 0; i < args.length; i += 2) {
    if (!['--input', '--out'].includes(args[i]) || !args[i + 1] || values[args[i]]) throw new Error('用法：node scripts/export-pdf.js --input report.html --out report.pdf');
    values[args[i]] = args[i + 1];
  }
  if (!values['--input'] || !values['--out'] || args.length !== 4) throw new Error('用法：node scripts/export-pdf.js --input report.html --out report.pdf');
  return { input: values['--input'], output: values['--out'] };
}
if (require.main === module) {
  (async () => { try { console.log(JSON.stringify(await exportPdf(...Object.values(parse(process.argv.slice(2)))))); }
    catch (error) { console.error(JSON.stringify({ status: 'error', error: error.message })); process.exitCode = 1; } })();
}
module.exports = { parse };
