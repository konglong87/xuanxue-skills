'use strict';
const { createHash } = require('node:crypto');
const PREFIX = '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">';
function reportHeader(css) {
  const hash = createHash('sha256').update(css).digest('base64');
  return `${PREFIX}\n<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'sha256-${hash}'; base-uri 'none'; form-action 'none'">`;
}
function checkReport(html) {
  const css = /<style>([^<]+)<\/style>/.exec(html)?.[1];
  return Boolean(css && html.startsWith(reportHeader(css))
    && !/<(?:script|iframe|object|embed|link|base)\b|<meta\b[^>]*refresh/i.test(html));
}
module.exports = { reportHeader, checkReport };
