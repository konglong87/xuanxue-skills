'use strict';
// Reserved exit codes for trusted adapters. No stderr or response body is retained.
const EXIT = Object.freeze({ ROUTE: 71, TRANSIENT: 72, MODEL: 73, CONFIG: 74 });
const FAILURE = Object.freeze({ [EXIT.ROUTE]: 'route', [EXIT.TRANSIENT]: 'route-transient',
  [EXIT.MODEL]: 'model-response', [EXIT.CONFIG]: 'adapter-config' });
const RETRYABLE = new Set(['timeout', 'route-transient', 'invalid-answer']);
const isRetryable = outcome => RETRYABLE.has(outcome);
const MAX_RETRIES = 2;
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

async function retryQuestion(invoke, { retries = 0, onAttempt, cancelled, sleep = delay }) {
  if (!Number.isInteger(retries) || retries < 0 || retries > MAX_RETRIES) throw new Error('重试次数越界');
  for (let attempt = 1; ; attempt++) {
    if (cancelled()) return { error: 'interrupted' };
    const start = Date.now();
    const result = await invoke();
    if (cancelled()) return { error: 'interrupted' };
    const outcome = result.row ? 'received' : result.error;
    onAttempt?.({ attempt, outcome, ms: Date.now() - start });
    // Never inspect correctness here: the first structurally valid answer is final.
    if (attempt > retries || !isRetryable(outcome)) return result;
    await sleep(1000 * attempt);
  }
}
module.exports = { EXIT, FAILURE, MAX_RETRIES, isRetryable, retryQuestion };
