#!/usr/bin/env node
'use strict';
module.exports = require('./agent-install/cross-check');
if (require.main === module) module.exports.run();
