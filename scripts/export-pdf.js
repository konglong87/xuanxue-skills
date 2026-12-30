#!/usr/bin/env node
'use strict';
const cli = require('../skills/_shared/pdf-cli');
if (require.main === module) cli.runPdf(process.argv.slice(2));
module.exports = cli;
