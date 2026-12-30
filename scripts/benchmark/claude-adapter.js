'use strict';
// Optional external CLI, not a runtime dependency. Reject non-text actions and extra turns.
const { spawn } = require('node:child_process');
const { createInterface } = require('node:readline');
const args = ['--bare', '--tools', '', '--strict-mcp-config', '--no-session-persistence',
  '--system-prompt', '只输出单个JSON，不使用工具。', '--output-format', 'stream-json', '--verbose', '-p'];

function verifiedResult(events) {
  const init = events.find(e => e.type === 'system' && e.subtype === 'init');
  const results = events.filter(e => e.type === 'result');
  const [result] = results;
  if (!Array.isArray(init?.tools) || init.tools.length || results.length !== 1 || result.is_error !== false
    || result.subtype !== 'success' || result.num_turns !== 1 || typeof result.result !== 'string') return null;
  const messages = events.filter(e => e.type === 'assistant');
  if (!messages.length || messages.some(e => !Array.isArray(e.message?.content)
    || e.message.content.some(c => !['text', 'thinking', 'redacted_thinking'].includes(c.type)))) return null;
  return result.result;
}

async function run() {
  const child = spawn('claude', args, { stdio: ['inherit', 'pipe', 'ignore'] });
  const done = new Promise(resolve => {
    child.on('error', () => resolve(false));
    child.once('close', code => resolve(code === 0));
  });
  const events = [];
  let bytes = 0;
  for await (const line of createInterface({ input: child.stdout })) {
    bytes += Buffer.byteLength(line) + 1;
    if (bytes > 1024 * 1024) throw new Error('stream limit');
    events.push(JSON.parse(line));
  }
  const value = await done && verifiedResult(events);
  if (value) process.stdout.write(value);
  else process.exitCode = 1;
}
if (require.main === module) run().catch(() => { process.exitCode = 1; });
module.exports = { verifiedResult };
