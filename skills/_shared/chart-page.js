'use strict';
const fs = require('node:fs');
const path = require('node:path');
const linkStyles = `
.reading-link { display: flex; justify-content: flex-end; margin: -7px 1px 12px; }
.reading-link a { color: #175548; font-size: 14px; text-decoration: none; border-bottom: 1px solid #98ada5; }
.reading-link a:hover { color: #ae412e; }
@media print { .reading-link { display: none; } }`;

function viewerStyles(directory, { history = false, extra = [] } = {}) {
  const historyStyles = history ? fs.readFileSync(path.join(__dirname, 'history.css'), 'utf8') : '';
  return (['viewer.css', ...extra].map(name => fs.readFileSync(path.join(directory, name), 'utf8')).join('\n') + linkStyles + historyStyles).replace(/\r\n?/g, '\n');
}
function readingLink(year) {
  if (!Number.isInteger(year)) throw new Error('图文报告年份无效');
  return `<div class="reading-link"><a href="report.html">阅读 ${year} 年图文报告　↗</a></div>`;
}
module.exports = { viewerStyles, readingLink };
