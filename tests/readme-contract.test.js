'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const compatibilityPath = path.join(ROOT, 'docs', 'agent-compatibility.json');
const CURRENT_SKILLS = [
  'bazi',
  'palm',
  'qimen',
  'love-marriage',
  'wealth-career',
  'ziwei',
];
const HOSTS = ['claude-code', 'codex', 'cursor', 'trae', 'workbuddy'];
const STATES = ['verified', 'experimental', 'unverified'];
const VERIFIED_EVIDENCE = ['install', 'discovery', 'runtime'];

function readJson(relative) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, relative), 'utf8'));
}

function readText(relative) {
  return fs.readFileSync(path.join(ROOT, relative), 'utf8');
}

describe('agent compatibility facts', () => {
  test('declares exactly six current skills and five target hosts', () => {
    const facts = readJson('docs/agent-compatibility.json');

    expect(facts.schemaVersion).toBe(1);
    expect(facts.projectVersion).toBe(readJson('package.json').version);
    expect(facts.currentSkills).toEqual(CURRENT_SKILLS);
    expect(facts.hosts.map(host => host.id)).toEqual(HOSTS);
    expect(new Set(facts.hosts.map(host => host.id)).size).toBe(HOSTS.length);
  });

  test('uses conservative support states backed by typed evidence', () => {
    const facts = readJson('docs/agent-compatibility.json');

    facts.hosts.forEach(host => {
      expect(STATES).toContain(host.status);
      expect(host.installRoots).toEqual({
        user: expect.any(String),
        project: expect.any(String),
      });
      expect(Array.isArray(host.evidence)).toBe(true);
      host.evidence.forEach(record => {
        expect(record).toEqual(expect.objectContaining({
          type: expect.stringMatching(/^(install|discovery|runtime|limitation)$/),
          status: expect.stringMatching(/^(passed|blocked|not-run)$/),
          checkedAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
          detail: expect.any(String),
        }));
      });

      if (host.status === 'verified') {
        const passed = new Set(host.evidence
          .filter(record => record.status === 'passed')
          .map(record => record.type));
        VERIFIED_EVIDENCE.forEach(type => expect(passed).toContain(type));
      }
    });
  });

  test('does not publish future skills through current plugin manifests', () => {
    const plugin = readJson('plugin.json');
    const marketplace = readJson('.claude-plugin/marketplace.json');
    const serialized = JSON.stringify({ plugin, marketplace });

    CURRENT_SKILLS.forEach(skill => expect(serialized).toContain(skill));
    ['face-reading', 'fengshui-naqi', 'divination'].forEach(skill => {
      expect(serialized).not.toContain(skill);
    });
  });

  test('compatibility facts file exists as valid JSON', () => {
    expect(fs.statSync(compatibilityPath).isFile()).toBe(true);
  });
});

describe('bilingual open-source onboarding', () => {
  const capabilityIds = [
    'bazi',
    'love-marriage',
    'wealth-career',
    'palm',
    'qimen',
    'ziwei',
    'face-reading',
    'fengshui-naqi',
    'divination',
  ];

  test('Chinese and English READMEs expose the centered release header', () => {
    const chinese = readText('README.md');
    const english = readText('README_EN.md');
    const version = readText('VERSION').trim();

    expect(chinese).toMatch(/(?:\[English\]\(README_EN\.md\)|<a href="README_EN\.md">English<\/a>)/);
    expect(english).toMatch(/(?:\[中文\]\(README\.md\)|<a href="README\.md">简体中文<\/a>)/);

    [chinese, english].forEach(readme => {
      expect(readme).toContain('<div align="center">');
      expect(readme).toContain('<h1>xuanxue-skills</h1>');
      expect(readme).toContain(`alt="Version v${version}"`);
      expect(readme).toContain('alt="MIT License"');
      expect(readme).toContain('alt="Node.js 18 or newer"');
      expect(readme).toContain('alt="Zero runtime dependencies"');
    });
  });

  test('bilingual previews link to the same local, nonempty JPEGs with descriptions', () => {
    const names = ['bazi', 'birth-window', 'evidence', 'share', 'trend', 'summary', 'history-compare', 'history', 'flow-mobile', 'ziwei', 'pair', 'bazi-long', 'career-long'];
    const expected = names.map(name => `docs/images/${name}.jpg`).sort();
    for (const file of ['README.md', 'README_EN.md']) {
      const links = [...readText(file).matchAll(/<a href="(docs\/images\/[^"]+)"><img src="([^"]+)" alt="([^"]+)"/g)];
      expect(links.map(([, href]) => href).sort()).toEqual(expected);
      for (const [, href, src, alt] of links) {
        expect(src).toBe(href);
        expect(alt.trim()).not.toBe('');
      }
    }
    for (const name of expected) {
      const bytes = fs.readFileSync(path.join(ROOT, name));
      expect(bytes.subarray(0, 3).toString('hex')).toBe('ffd8ff');
      expect(bytes.subarray(-2).toString('hex')).toBe('ffd9');
    }
  });

  test('both READMEs state four differentiators and capability rows', () => {
    const chinese = readText('README.md');
    const english = readText('README_EN.md');

    ['代码计算', '流派并列', '现实核验', '安全边界'].forEach(label => {
      expect(chinese).toContain(label);
    });
    ['Code-backed calculation', 'Schools in parallel', 'Reality checks', 'Safety boundaries']
      .forEach(label => expect(english).toContain(label));
    capabilityIds.forEach(id => {
      expect(chinese).toContain(`\`${id}\``);
      expect(english).toContain(`\`${id}\``);
    });
  });

  test('both READMEs mirror host states from the machine-readable facts', () => {
    const facts = readJson('docs/agent-compatibility.json');
    const chinese = readText('README.md');
    const english = readText('README_EN.md');

    facts.hosts.forEach(host => {
      expect(chinese).toContain(`\`${host.id}\``);
      expect(chinese).toContain(`\`${host.status}\``);
      expect(english).toContain(`\`${host.id}\``);
      expect(english).toContain(`\`${host.status}\``);
    });
  });

  test('documents the real npx install, verify and uninstall commands', () => {
    const readmes = `${readText('README.md')}\n${readText('README_EN.md')}`;
    ['install', 'verify', 'uninstall'].forEach(command => {
      expect(readmes).toContain(
        `npx --yes github:konglong87/xuanxue-skills ${command} --agent codex --scope user`,
      );
    });
    expect(readmes).not.toContain('npx skills add');
  });

  test('offers a beginner-friendly install prompt before terminal commands', () => {
    const chinese = readText('README.md');
    const english = readText('README_EN.md');
    const repository = 'https://github.com/konglong87/xuanxue-skills';

    expect(chinese).toContain(`帮我安装 ${repository}`);
    expect(english).toContain(`Please install ${repository}`);
    expect(chinese.indexOf(`帮我安装 ${repository}`)).toBeLessThan(chinese.indexOf('npx --yes'));
    expect(english.indexOf(`Please install ${repository}`)).toBeLessThan(english.indexOf('npx --yes'));
  });

  test('puts the non-technical quick start and copyable questions before technical details', () => {
    const chinese = readText('README.md');
    const english = readText('README_EN.md');

    expect(chinese).toContain('## 30 秒开始');
    expect(chinese).toContain('## 你可以问什么');
    expect(chinese).toContain('## 给技术用户');
    expect(chinese).toContain('请根据我的出生资料，做一次完整的八字综合分析');
    expect(chinese.indexOf('## 30 秒开始')).toBeLessThan(chinese.indexOf('## 你可以问什么'));
    expect(chinese.indexOf('## 你可以问什么')).toBeLessThan(chinese.indexOf('## 给技术用户'));

    expect(english).toContain('## Start in 30 seconds');
    expect(english).toContain('## What you can ask');
    expect(english).toContain('## For technical users');
    expect(english.indexOf('## Start in 30 seconds')).toBeLessThan(english.indexOf('## What you can ask'));
    expect(english.indexOf('## What you can ask')).toBeLessThan(english.indexOf('## For technical users'));
  });

  test('keeps face reading future-only with the approved privacy wording', () => {
    const chinese = readText('README.md');
    const english = readText('README_EN.md');

    expect(chinese).toContain('因人脸隐私暂不开放');
    expect(english).toContain('Not available due to facial-image privacy concerns.');
  });
});
