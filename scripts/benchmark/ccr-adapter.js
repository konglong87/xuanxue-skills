'use strict';
// One synthetic question per request, no tools, no files or conversation history.
const ENDPOINT = 'http://127.0.0.1:3456/v1/messages';
function responseText(body, model) {
  if (body?.model !== model || body.stop_reason !== 'end_turn' || !Array.isArray(body.content)
    || body.content.some(part => !['text', 'thinking', 'redacted_thinking'].includes(part.type))) return null;
  const text = body.content.filter(part => part.type === 'text');
  return text.length === 1 && typeof text[0].text === 'string' ? text[0].text : null;
}
async function run(route) {
  const [provider, model, extra] = route.split(',');
  if (!provider || !model || extra !== undefined || !process.env.ANTHROPIC_AUTH_TOKEN
    || new URL(process.env.ANTHROPIC_BASE_URL).origin !== new URL(ENDPOINT).origin) throw new Error('local CCR required');
  let content = '';
  for await (const chunk of process.stdin.setEncoding('utf8')) content += chunk;
  const response = await fetch(ENDPOINT, {
    method: 'POST', redirect: 'error', headers: { 'content-type': 'application/json',
      'anthropic-version': '2023-06-01', authorization: `Bearer ${process.env.ANTHROPIC_AUTH_TOKEN}` },
    body: JSON.stringify({ model: route, max_tokens: 2048, thinking: { type: 'disabled' },
      system: '只输出单个 JSON 对象，禁止 Markdown 代码围栏，不使用工具。', messages: [{ role: 'user', content }] }),
  });
  const answer = response.ok && responseText(await response.json(), model);
  if (!answer) throw new Error('no verified answer');
  process.stdout.write(answer);
}
if (require.main === module) run(process.argv[2]).catch(() => { process.exitCode = 1; });
module.exports = { responseText };
