'use strict';

// Opt-in local CLI discovery only. Never send a user turn or inherit account credentials.
const { spawn } = require('node:child_process');
const { createInterface } = require('node:readline');
const { mkdirSync } = require('node:fs');
const path = require('node:path');
const { PUBLISHED_SKILLS } = require('./agent-install/constants');
const { version } = require('../package.json');
const TIMEOUT_MS = 15000;
const HOSTS = Object.freeze(['codex', 'claude-code']);
const hasSkills = names => PUBLISHED_SKILLS.every(name => names.includes(name));

function request(target, env, cwd) {
  if (target === 'claude-code') return {
    command: 'claude', args: ['-p', '--input-format', 'stream-json', '--output-format', 'stream-json',
      '--verbose', '--no-session-persistence', '--setting-sources', 'project', '--tools', ''],
    env: { ...env, CLAUDE_CONFIG_DIR: path.join(env.HOME, '.claude'), CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1',
      DISABLE_AUTOUPDATER: '1', DISABLE_TELEMETRY: '1' },
    start: { type: 'control_request', request_id: 'check', request: { subtype: 'initialize' } },
    receive(message) {
      if (message.type !== 'control_response' || message.response?.request_id !== 'check') return;
      return message.response.subtype === 'success' && hasSkills(message.response.response.commands.map(c => c.name));
    },
  };
  if (target !== 'codex') throw new Error('Unsupported discovery target');
  const home = path.join(env.HOME, '.codex');
  mkdirSync(home, { recursive: true });
  return {
    command: 'codex', args: ['app-server'], env: { ...env, CODEX_HOME: home },
    start: { method: 'initialize', id: 1, params: { clientInfo: { name: 'xuanxue_qa', version } } },
    receive(message, send) {
      if (message.id === 1) {
        if (message.error) return false;
        send({ method: 'initialized', params: {} });
        send({ method: 'skills/list', id: 2, params: { cwds: [cwd], forceReload: true } });
      }
      if (message.id !== 2) return;
      const row = message.result?.data.find(item => item.cwd === cwd);
      return !!row && !row.errors.length && hasSkills(row.skills.filter(s => s.enabled && s.scope === 'repo').map(s => s.name));
    },
  };
}

function discover(target, env, cwd) {
  const probe = request(target, env, cwd);
  return new Promise(resolve => {
    const child = spawn(probe.command, probe.args, { cwd, env: probe.env, stdio: ['pipe', 'pipe', 'ignore'] });
    const timer = setTimeout(() => child.kill('SIGKILL'), TIMEOUT_MS);
    const send = msg => child.stdin.write(`${JSON.stringify(msg)}\n`);
    let found;
    child.on('error', () => { found = false; });
    child.stdin.on('error', () => { found = false; });
    createInterface({ input: child.stdout }).on('line', line => {
      if (found !== undefined) return;
      try { found = probe.receive(JSON.parse(line), send); } catch { found = false; }
      if (found !== undefined) child.stdin.end();
    });
    child.on('close', code => {
      clearTimeout(timer);
      resolve(found && code === 0 ? 'passed' : 'blocked');
    });
    send(probe.start);
  });
}
module.exports = { discover, HOSTS };
