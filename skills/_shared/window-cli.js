'use strict';
const { runJsonCli } = require('./json-cli');
const { compareWindow } = require('./birth-window');
function runWindow(args) {
  return runJsonCli(input => {
    if (args.length && (args.length !== 2 || args[0] !== '--out' || !args[1]?.trim() || args[1].startsWith('-'))) {
      throw new Error('用法：birth-window [--out 新目录]');
    }
    const result = compareWindow(input);
    if (!args.length) return result;
    const visuals = require('./window-page').writeWindow(result, args[1]);
    return { status: result.status, count: result.candidates.length, visuals };
  });
}
module.exports = { runWindow };
