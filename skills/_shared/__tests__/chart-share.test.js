'use strict';
const vm = require('node:vm');
const { shareSource } = require('../chart-share');
const { bindChartExport } = require('../chart-export');

// Evaluate exactly what ships in the CSP-hashed script, without access to a page or chart.
const privateText = '陈某 1991-02-18 09:30 甲子 乙丑 丙寅 丁卯 36岁 命宫 天府 历史 2026';
const themes = [
  ['bazi', 'cycles', '八字', '顺时而行'],
  ['bazi', 'career', '事业', '积微成著'],
  ['ziwei', undefined, '紫微', '循光而望'],
  ['love-marriage', undefined, '合盘', '相听相伴'],
];

test.each(themes)('%s / %s only draws fixed editorial text and local art', (skill, mode, label, title) => {
  const source = shareSource(skill);
  expect(source).not.toMatch(/<\/script|\bdocument\b|\bfetch\b|\bmodel\b|\bstorage\b/i);
  const snapshot = vm.runInNewContext(source);
  const { name, svg } = snapshot(mode, privateText);
  expect(name).toBe(`岁序-脱敏分享-${title}`);
  expect(svg).toContain('width="540" height="720"');
  expect(svg).not.toMatch(/<script|foreignObject|<metadata|\bon\w+=|href="(?!data:image\/jpeg;base64,)/i);
  const text = [...svg.matchAll(/<text\b[^>]*>([^<]*)<\/text>/g)].map(match => match[1]);
  expect(text).toEqual(['岁序', `${label} · 寄语`, title, expect.any(String), '留一问', expect.any(String)]);
  expect(text.join('')).not.toMatch(/\d|陈某|出生|四柱|日主|甲子|命宫|天府|历史|回溯|流年|虚岁|换日/);
  expect(snapshot(mode)).toEqual({ name, svg });
  for (const input of ['natal', 'life', privateText, { title: privateText }, '__proto__']) {
    expect(snapshot(input)).toEqual(snapshot());
  }
  if (skill !== 'bazi') expect(snapshot('career')).toEqual(snapshot());
});

test('rejects unknown themes rather than accepting arbitrary labels or paths', () => {
  expect(() => shareSource(privateText)).toThrow('不支持的分享主题');
});

// Only the two elements required for a local raster download are available.
function exporter({ fail, share = true } = {}) {
  const button = {}, notice = {}, downloads = [], blobs = [];
  const canvas = {
    getContext: () => ({ drawImage() {} }),
    toBlob(done, type) { done(fail === 'encode' ? null : new Blob([], { type })); },
  };
  const context = {
    Blob, setTimeout: jest.fn(), clearTimeout: jest.fn(),
    URL: {
      createObjectURL(blob) { blobs.push(blob); return `blob:${blobs.length}`; },
      revokeObjectURL: jest.fn(),
    },
    Image: class {
      naturalWidth = 540;
      naturalHeight = 720;
      async decode() { if (fail === 'decode') throw new Error(privateText); }
    },
    document: {
      createElement(tag) {
        if (tag === 'canvas') return canvas;
        if (tag === 'a') return { click() { downloads.push([this.href, this.download]); } };
        throw new Error(tag);
      },
    },
  };
  const bind = vm.runInNewContext(`(${bindChartExport.toString()})`, context);
  const card = vm.runInNewContext(shareSource('ziwei'));
  bind(button, notice, share ? card : () => ({ name: '原图', svg: privateText }), { share });
  return { button, notice, downloads, blobs, canvas, context };
}

test('one click encodes the safe snapshot at 1080 × 1440 and downloads only a PNG', async () => {
  const { button, notice, downloads, blobs, canvas, context } = exporter();
  await button.onclick();
  expect([canvas.width, canvas.height]).toEqual([1080, 1440]);
  expect(await blobs[0].text()).toBe(vm.runInNewContext(shareSource('ziwei'))().svg);
  expect(blobs[1].type).toBe('image/png');
  expect(downloads).toEqual([['blob:2', '岁序-脱敏分享-循光而望.png']]);
  expect(context.URL.revokeObjectURL).toHaveBeenCalledWith('blob:1');
  expect(notice.textContent).toContain('未上传');
  expect(button.disabled).toBe(false);
});

test.each(['decode', 'encode'])('%s failure never falls back to another download for sharing', async fail => {
  const { button, notice, downloads, context } = exporter({ fail });
  await button.onclick();
  expect(downloads).toEqual([]);
  expect(notice.textContent).toContain('未导出');
  expect(notice.textContent).not.toContain(privateText);
  expect(context.URL.revokeObjectURL).toHaveBeenCalledWith('blob:1');
  expect(button.disabled).toBe(false);
});

test('the existing private image export retains its SVG fallback', async () => {
  const { button, downloads } = exporter({ fail: 'encode', share: false });
  await button.onclick();
  expect(downloads).toEqual([['blob:2', '原图.svg']]);
});
