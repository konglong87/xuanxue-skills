#!/usr/bin/env node
'use strict';
const { runJsonCli } = require('../../skills/_shared/json-cli');
const { analyze: analyzeBazi } = require('../../skills/bazi/lib/analyze');
const { analyze: analyzeZiwei } = require('../../skills/ziwei/lib/analyze');
const { crossSystemAudit } = require('../../skills/_shared/cross-system');
const debug = require('node:util').debuglog('xuanxue');
function crossCheck(input) {
  debug('cross-check: calculating bazi and ziwei independently');
  const bazi = analyzeBazi(input);
  const ziwei = analyzeZiwei(input);
  const audit = crossSystemAudit({ bazi, ziwei });
  debug('cross-check: status=%s same=%d different=%d', audit.status, audit.summary?.same || 0, audit.summary?.different || 0);
  return { status: audit.status, audit };
}
function run() { return runJsonCli(crossCheck); }
if (require.main === module) run();
module.exports = { crossCheck, run };
