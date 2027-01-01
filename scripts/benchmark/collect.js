'use strict';

const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { isPlainObject } = require('../../core/_shared/objects');
const { buildSuite } = require('./suite');

const { FAILURE, retryQuestion } = require('./attempts');
const USAGE = 'node scripts/benchmark/collect.js [--hard | --reading | --contrast] --model <label> [--jobs 1] [--timeout 60000] -- <executable> [args...]';
const DEFAULTS = Object.freeze({ jobs: 1, timeout: 60_000 });
const MAX_JOBS = 2;
const MAX_TIMER = 2 ** 31 - 1;
const MAX_BYTES = 64 * 1024;
const GROUP = process.platform !== 'win32';
const SIGNALS = { SIGINT: 130, SIGTERM: 143 };

// 只读 --export 的公开投影。最后一行是原题；不拼接相邻题或参考示例。
function buildPrompt({ instructions }, question, context) {
  return [
    '请独立完成以下单题。仅依据题面作答，不调用工具，不检索文件或网络。',
    instructions.output, instructions[question.task],
    ...(context ? [`题面附录（本题确定性排盘记录）：${JSON.stringify(context)}`] : []),
    '只输出有效 JSON，不要 Markdown 代码围栏、推理过程或其他文字。题目：',
    JSON.stringify(question), '',
  ].join('\n');
}

function parseArgs(args) {
  const split = args.indexOf('--');
  const command = args[split + 1];
  if (split < 2 || split % 2 || !command?.trim()) return null;
  const options = new Map();
  for (let i = 0; i < split; i += 2) {
    const key = args[i];
    const value = args[i + 1];
    if (!['--model', '--jobs', '--timeout'].includes(key) || options.has(key)) return null;
    if (key === '--model') {
      if (!value.trim() || value.startsWith('--')) return null;
    } else if (!/^[1-9]\d*$/.test(value) || Number(value) > MAX_TIMER) return null;
    if (key === '--jobs' && Number(value) > MAX_JOBS) return null;
    options.set(key, value);
  }
  if (!options.has('--model')) return null;
  return {
    model: options.get('--model'), jobs: Number(options.get('--jobs') ?? DEFAULTS.jobs),
    timeout: Number(options.get('--timeout') ?? DEFAULTS.timeout),
    command: command.includes('/') || command.includes(path.sep) ? path.resolve(command) : command,
    args: args.slice(split + 2),
  };
}

function exact(value, keys) {
  return isPlainObject(value) && Object.keys(value).length === keys.length && keys.every(k => Object.hasOwn(value, k));
}

// 只验传输结构，内容对错（含流派、引用、判词）交给 --score，不修补答案。
function validAnswer(row, q) {
  if (row?.id !== q.id) return false;
  if (q.task === 'chart') {
    const policies = ['dayBoundary', 'useTrueSolar', 'yearBoundary'].filter(k => Object.hasOwn(q.input, k));
    return exact(row, ['id', 'school', 'facts']) && exact(row.school, policies)
      && policies.every(k => typeof row.school[k] === typeof q.input[k])
      && exact(row.facts, q.fields) && q.fields.every(k => typeof row.facts[k] === 'string');
  }
  const refs = v => Array.isArray(v) && v.every(id => typeof id === 'string');
  return exact(row, ['id', 'claims']) && exact(row.claims, Object.keys(q.statements))
    && Object.values(row.claims).every(c => exact(c, ['verdict', 'support', 'counter'])
      && typeof c.verdict === 'string' && refs(c.support) && refs(c.counter));
}

function decode(chunks, question) {
  try {
    const row = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)));
    if (validAnswer(row, question)) return { row };
  } catch { /* 解析异常可能含原文。 */ }
  return { error: 'invalid-answer' };
}

function stop(child) {
  if (!child.pid) return;
  try {
    if (GROUP) process.kill(-child.pid, 'SIGKILL');
    else child.kill('SIGKILL');
  } catch { /* 进程组可能已退出。 */ }
}

function invoke(options, cwd, prompt, question, active) {
  return new Promise(resolve => {
    const env = { ...process.env, PWD: cwd };
    delete env.OLDPWD;
    delete env.INIT_CWD;
    const child = spawn(options.command, options.args, { cwd, env, shell: false, detached: GROUP, stdio: 'pipe' });
    active.add(child);
    const chunks = [];
    let bytes = 0;
    let error;
    function fail(reason) {
      if (error) return;
      error = reason;
      stop(child);
    }
    const timer = setTimeout(() => fail('timeout'), options.timeout);
    child.on('error', () => fail('spawn'));
    for (const stream of child.stdio) {
      stream.on('error', () => fail('io'));
    }
    for (const stream of [child.stdout, child.stderr]) {
      stream.on('data', chunk => {
        bytes += chunk.length;
        if (bytes > MAX_BYTES) return fail('output-limit');
        if (!error && stream === child.stdout) chunks.push(chunk);
      });
    }
    // 即使主进程已退出，同组子孙也可能持有管道，导致 close 不到达。
    child.once('exit', () => { if (GROUP) stop(child); });
    child.once('close', code => {
      clearTimeout(timer);
      active.delete(child);
      if (code !== 0) error ||= FAILURE[code] || 'exit';
      resolve(error ? { error } : decode(chunks, question));
    });
    child.stdin.end(prompt);
  });
}

async function collect(packet, options) {
  const active = new Set();
  const rows = [];
  const queue = packet.cases.entries();
  let interrupted;
  function cancel(signal) {
    interrupted = signal;
    active.forEach(stop);
  }
  async function worker() {
    while (!interrupted) {
      const next = queue.next();
      if (next.done) return;
      const [index, q] = next.value;
      const prompt = buildPrompt(packet, q, options.context);
      const result = await retryQuestion(async () => {
        let cwd;
        try {
          cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'xuanxue-bench-'));
          return await invoke(options, cwd, prompt, q, active);
        } catch {
          return { error: 'setup' };
        } finally {
          if (cwd) fs.rmSync(cwd, { recursive: true, force: true, maxRetries: 2 });
        }
      }, { retries: options.retries, onAttempt: options.onAttempt, cancelled: () => Boolean(interrupted) });
      if (result.row) rows[index] = result.row;
      else console.error(`${q.id}: ${result.error}`);
    }
  }
  for (const signal of Object.keys(SIGNALS)) process.on(signal, cancel);
  try {
    await Promise.all(Array.from({ length: Math.min(options.jobs, packet.cases.length) }, worker));
    if (interrupted) process.exitCode = SIGNALS[interrupted];
    return { version: packet.version, model: options.model, answers: rows.filter(Boolean) };
  } finally {
    for (const signal of Object.keys(SIGNALS)) process.off(signal, cancel);
  }
}

async function main(args) {
  const suites = new Map([
    ['--hard', () => buildSuite(true)],
    ['--reading', () => require('./reading-cases').buildReadingSuite()],
    ['--contrast', () => require('./reading-contrast').buildContrastSuite()],
  ]);
  const build = suites.get(args[0]);
  if (build) args = args.slice(1);
  const options = parseArgs(args);
  if (!options) {
    console.error(USAGE);
    if (args.length !== 1 || args[0] !== '--help') process.exitCode = 2;
    return;
  }
  const suite = build ? build() : buildSuite();
  const submission = await collect(suite.packet, options);
  console.log(JSON.stringify(submission));
}

if (require.main === module) {
  main(process.argv.slice(2)).catch(() => {
    console.error('Xuanxue-Bench: 采集器异常');
    process.exitCode = 2;
  });
}

module.exports = { buildPrompt, collect, parseArgs, validAnswer };
