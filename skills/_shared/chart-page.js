'use strict';
const fs = require('node:fs');
const path = require('node:path');
const linkStyles = `
.reading-link { display: grid; align-items: center; grid-template-columns: auto 1fr auto; gap: 12px; margin: -4px 1px 14px; }
.reading-link a { color: #175548; font-size: 14px; text-decoration: none; border-bottom: 1px solid #98ada5; }
.reading-link a:hover { color: #ae412e; }
#share { display: flex; align-items: center; gap: 6px; padding: 0 14px; min-height: 42px; font-size: 14px; font-weight: 500; border: 1px solid #94b4a6; border-radius: 9px; background: #edf4eb; color: #175548; }
#share:hover:not(:disabled) { background: #dceadb; }
#share:disabled { opacity: .5; cursor: wait; }
#shareHint { font-size: 13px; line-height: 1.5; color: #50645e; }
@media (max-width: 600px) {
  .reading-link { grid-template-columns: auto auto; justify-content: space-between; gap: 5px 6px; }
  .reading-link a { font-size: 13px; justify-self: end; }
  #share { min-height: 44px; padding: 0 10px; }
  #shareHint { grid-area: 2 / 1 / 3 / -1; font-size: 12px; }
}
@media print { .reading-link { display: none; } }`;

function viewerStyles(directory, { history = false, extra = [] } = {}) {
  const historyStyles = history ? fs.readFileSync(path.join(__dirname, 'history.css'), 'utf8') : '';
  return (['viewer.css', ...extra].map(name => fs.readFileSync(path.join(directory, name), 'utf8')).join('\n') + linkStyles + historyStyles).replace(/\r\n?/g, '\n');
}
function chartActions(year) {
  if (!Number.isInteger(year)) throw new Error('图文报告年份无效');
  return `<div class="reading-link">
    <button type="button" id="share" aria-label="保存脱敏分享图 PNG" aria-describedby="shareHint"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2 3 6v6q0 6 9 10 9-4 9-10V6Z M8 12l3 3 5-6"/></svg>脱敏分享图</button>
    <span id="shareHint">仅保存插画与寄语 PNG，不含个人命盘，不上传。</span>
    <a href="report.html">阅读 ${year} 年图文报告　↗</a></div>`;
}
module.exports = { viewerStyles, chartActions };
