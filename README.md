<div align="center">

<h1>xuanxue-skills</h1>

<p><strong>让你的 AI Agent 读懂八字、紫微斗数、婚恋、事业财运、手相与奇门局盘</strong></p>

<p>
  简体中文 · <a href="README_EN.md">English</a> ·
  <a href="#30-秒开始">快速开始</a> ·
  <a href="#当前能力">能力清单</a>
</p>

<p>
  <a href="https://github.com/konglong87/xuanxue-skills/blob/main/VERSION"><img alt="Version v0.8.0" src="https://img.shields.io/badge/version-v0.8.0-2563eb?style=flat-square"></a>
  <a href="LICENSE"><img alt="MIT License" src="https://img.shields.io/badge/license-MIT-16a34a?style=flat-square"></a>
  <a href="package.json"><img alt="Node.js 18 or newer" src="https://img.shields.io/badge/Node.js-18%2B-339933?style=flat-square&logo=nodedotjs&logoColor=white"></a>
  <img alt="Zero runtime dependencies" src="https://img.shields.io/badge/runtime_dependencies-0-7c3aed?style=flat-square">
</p>

<p><sub>支持 Claude Code · Codex · Cursor · Trae · WorkBuddy</sub></p>

</div>

不需要记技能名称，也不需要懂命理术语。安装后，直接用日常语言提问即可。

## 30 秒开始

在 WorkBuddy、Codex、Claude Code、Cursor 或 Trae 里直接说：

```text
帮我安装 https://github.com/konglong87/xuanxue-skills
```

安装完成后，再说：

```text
请验证 xuanxue-skills 是否安装成功，并告诉我现在可以使用哪些能力。
```

只要当前 Agent 能执行终端命令，它就可以读取本仓库说明并完成安装。如果它不能执行终端命令，请使用后面的[手动安装](#手动安装)。

## 你可以问什么

直接复制下面的话，再换成你自己的资料。

| 你想了解 | 可以这样问 | 需要准备 |
|---|---|---|
| 八字综合 | `请根据我的出生资料，做一次完整的八字综合分析，并说明不同流派的差异。` | 出生日期、时间、地点、性别 |
| 婚恋情感 | `请分析我的婚恋情感倾向、相处模式和阶段变化，不要下必婚必离的结论。` | 完整出生资料 + 具体问题 |
| 事业财运 | `请分析我的事业方向、工作特点和财运节奏，不要承诺收益。` | 完整出生资料 + 具体问题 |
| 手相 | `请根据这两张手掌照片分析手型、掌丘、主线和特殊纹路。` | 清晰的双手掌心照片 |
| 紫微斗数 | `请根据我的出生资料排一张紫微斗数命盘，并说明命宫、身宫、十四主星和四化。` | 出生日期、时间、地点、性别 |
| 奇门局盘 | `请判读这张奇门局盘，并逐宫说明判断依据。` | 外部奇门 APP 已排好的完整局盘 |

八字提问示例：

```text
请根据我的出生资料，做一次完整的八字综合分析。
出生日期：1990-01-01
出生时间：12:00
出生地点：上海
性别：男
重点想看：性格、婚恋、事业财运，以及 2026 年趋势
请列出换日、起运、旺衰和格局的不同流派结论，不要替我偷偷选择流派。
```

资料不完整时，技能会一次问清缺少的信息，不会自行猜测出生时间或地点。

## 使用前准备

| 场景 | 最好提供什么 |
|---|---|
| 八字、紫微斗数、婚恋、事业财运 | 公历出生日期、尽量准确的出生时间、出生城市、性别；海外或历史出生记录最好补充当时的时区 |
| 手相 | 左右手分别拍摄，掌心朝上，自然光，画面清晰，不开美颜，不遮挡掌纹 |
| 奇门 | 可信 APP 已生成的完整局盘截图，或逐宫文字转录；本项目当前不自行起局 |

## 当前能力

| 能力 | 状态 | 普通用户需要知道的边界 |
|---|---|---|
| `bazi` 八字综合 | 已开放 | 代码排盘，并列展示换日、起运、旺衰、格局和喜用等流派差异 |
| `love-marriage` 婚恋情感 | 已开放 | 单人分析、双人合盘与四柱交互图，不断言必婚、必离或他人的隐私事实 |
| `wealth-career` 事业财运 | 已开放 | 分析方向、节奏和风险，不保证收益，不替代投资或职业建议 |
| `palm` 手相 | 已开放 | 宿主 Agent 负责多模态观察（看图），代码负责验证观察结构；结论必须对应照片中的实际特征 |
| `ziwei` 紫微斗数 | 已开放 | 十二宫图、亮度、大限与流年；年界/日界有完整对照盘；闰月、四化仅支持声明口径，宿主验收待完成 |
| `qimen` 外部奇门局盘 | 已开放 | 只判读可信外部 APP 已起好的局盘，当前不自行起局 |
| `face-reading` 面相 | 规划中，暂不开放 | **因人脸隐私暂不开放** |
| `fengshui-naqi` 风水纳气 | future | 计算内核已有部分能力，完整用户技能尚未开放 |
| `divination` 占卜 | future | 尚未实现，不在当前安装清单中 |

## 大运流年图、紫微星盘与婚恋合盘

对 Agent 说：**「排完八字后，把目标年的大运和十年流年画出来，给我图片和可切换年份的页面。」**

完整资料通过校验后，支持交付文件的宿主可同时给出大运流年、人生阶段、事业财运、四柱详盘四张 SVG 结果图、交互页面、图文报告和 Markdown 正文。先点十年大运，再点年份查十神、五行、纳音及与日支的关系。「岁运对照」会说明哪些组合原局已有、哪些需要大运和流年共同补齐，并给出柱位、复核条件和反例问题。「排盘口径」能切换两种起运折算法；换日有分歧时可切换对照盘。「保存图片」按当前选择导出高清 PNG。

**想看某个月或某一天？** 在八字或事业页选择年份，点「流月与流日」，再点一个节令、选择流日。点「保存长图」可将当前视图、十二节月和选中流日存为一张图；初始长图是 `long.svg`。八字、事业和紫微页可按用户提供的[历史标记](docs/CROSS-SYSTEM.md)跳到对应年份。标记保留在页面和报告中，不写入分享图。

本地运行（以下为虚构示例，输出目录须为新目录）：

```sh
printf '%s\n' '{"birthDate":"1991-02-18","birthTime":"09:30","longitude":120,"utcOffsetMinutes":480,"gender":"male","targetYear":2026}' | node scripts/agent-install/cli.js deliver --out ./chart-output/demo
```

在 `deliver` 命令末尾加 `--pdf`，可同时获得带页码的离线 PDF（需要本机 Chrome 或 Chromium）。查看 `pdf.status` 确认成功；不可用时仍保留网页、图片和文字。报告首页列出年度摘要、版本和主盘口径，末尾提供白话术语和自愿反馈模板。需要对照两个体系时运行 `xuanxue-skills cross-check < birth.json`，结果会把相同口径、不同口径和独立证据分开。历史回溯只接受结构化用户标记，见 [跨体系核验](docs/CROSS-SYSTEM.md)。使用 `xuanxue-skills pdf --input report.html --out report.pdf` 可以把已有报告导出为本地 PDF。点「人生阶段」查看八步大运的 80 个年份，深浅只表示流年关联的柱对数，不代表吉凶。点「事业财运」查看所选十年的复盘主题、尝试方向与代价。要直接打开专题，用 `deliver --skill wealth-career --out ./chart-output/career`，沿用同一份出生输入。紫微交互页点选宫位后，可对照星曜组合、三方四正、本命与限年四化。

用浏览器打开 `chart-output/demo/report.html` 读图文报告，可打印或另存为 PDF。点击“打开交互盘”进入 `index.html`，切换年份查看[原局、大运和流年关系](docs/BAZI-LAYERS.md)，或者直接看 `dayun.svg`、`natal.svg`。`deliver` 成功时只返回状态与文件路径，`chart` 额外返回完整计算 JSON。所有图表在本机生成，不联网。页面和图片不附原始出生日期、时分或坐标，但仍含四柱、年份与虚岁；不要公开个人命盘或终端返回的完整 JSON。详见[图表使用与验收](docs/CHARTS.md)。

还可以说「给我紫微十二宫图，标出今年的四化」或「把双方的四柱放在一起，让我点开看每组关系」。本地入口：

```sh
node scripts/agent-install/cli.js deliver --skill ziwei --out ./chart-output/stars < birth.json
node scripts/agent-install/cli.js deliver --skill love-marriage --out ./chart-output/pair < pair.json
```

`birth.json` 可用上面的示例；`pair.json` 是 `{ "personA": <甲方出生对象>, "personB": <乙方出生对象>, "targetYear": 2026 }`，双方同意后再使用。详见[数据示例](docs/CHARTS.md)、[八字规则与反证](docs/BAZI-RULES.md)、[紫微限年对照](docs/ZIWEI-ADVANCED.md)。开发者用 `npm run bench` 自测 [Xuanxue-Bench](docs/XUANXUE-BENCH.md) 评分器。另见[356 条黄金案例及来源分级](docs/GOLDEN-CASES.md)、[裸答与排盘辅助配对实测（含 hard-v1）](docs/BENCH-COLLECT.md)。历法核验、规则回归和模型保真分开报告，均不是现实预测率。

## 为什么不是普通提示词

- **代码计算**：模型先识别歧义、选择排盘口径并提出 `researchPlan`，共享计算内核执行计划、复算对照口径并做一致性校验；不让模型凭印象心算或覆盖结果。
- **流派并列**：遇到换日、起运、旺衰、格局和喜用等分歧时，同时展示方法、依据与结果。
- **现实核验**：把判读写成你可以结合现实检查的倾向和问题，不虚构已经发生的人生事件。
- **安全边界**：不保证收益，不断言必婚必离，不作医疗诊断，不把传统文化解释包装成确定事实。

## 请先了解这些边界

- 本项目用于中国传统术数文化研究与娱乐，不构成医疗、投资、职业、法律或其他专业建议。
- 出生资料、手掌照片和局盘由你选择的 Agent 宿主处理。本项目本身不上传或持久化这些资料，宿主平台的数据政策仍然适用。
- 名人案例只用于检查排盘计算是否正确，不用于证明人生经历可以被命理准确预测。
- 手相中的健康相关观察只可表达体质或精力倾向，不构成医疗诊断。

## 给技术用户

### 手动安装

需要 Node.js 18 或更高版本。下面以 Codex 的个人安装为例：

```bash
npx --yes github:konglong87/xuanxue-skills install --agent codex --scope user
npx --yes github:konglong87/xuanxue-skills verify --agent codex --scope user
```

把 `codex` 替换为 `claude-code`、`cursor`、`trae` 或 `workbuddy`。使用 `--scope user` 安装到个人环境；在目标项目目录中使用 `--scope project` 安装到当前项目。

安装器会把完整的 `core/`、`vendor/` 和 `skills/` 复制到稳定的版本目录，再创建宿主可发现的技能入口。普通的单 skill 复制工具会遗漏共享计算内核，因此不适用于本项目。

安全卸载：

```bash
npx --yes github:konglong87/xuanxue-skills uninstall --agent codex --scope user
```

卸载器只删除仍由本项目拥有的入口，不会删除用户改写的路径或其他技能。

### Claude Code marketplace

```bash
claude plugin marketplace add konglong87/xuanxue-skills
claude plugin install xuanxue-skills@xuanxue-skills
```

本地开发加载：

```bash
git clone https://github.com/konglong87/xuanxue-skills.git
claude --plugin-dir /absolute/path/to/xuanxue-skills
```

### Agent 兼容状态

`verified` 表示已完成宿主发现和真实调用；`experimental` 表示安装器已验证，但宿主真机证据仍不完整。详细记录见 [agent-compatibility.json](docs/agent-compatibility.json)。

| Agent | 状态 | 当前证据 |
|---|---|---|
| `claude-code` | `experimental` | 原五技能有历史宿主证据；新增紫微尚未完成宿主发现与真实调用 |
| `codex` | `experimental` | 官方路径和安装器探针通过；当前测试机的 CLI 异常退出，未完成宿主发现 |
| `cursor` | `experimental` | 安装生命周期和运行探针通过；真实发现受测试机登录状态阻塞 |
| `trae` | `experimental` | 路径映射和安装生命周期通过；当前没有可用的 Trae 真机 |
| `workbuddy` | `experimental` | 已确认技能目录和导入逻辑；宿主内真实发现与调用仍待完成 |

### 架构与验证

```text
core/ganzhi <- core/calendar <- skills/bazi
                                <- skills/love-marriage
                                <- skills/wealth-career

core/direction <- core/naqi
core/ganzhi + core/direction <- skills/qimen
core/calendar -> core/ziwei -> skills/ziwei
host vision -> skills/palm contract
```

`core/` 不依赖 skills。五个宿主共享同一份计算内核和运行时，运行时零外部依赖；内联的 `lunar-javascript` 保留 MIT 许可证与来源。

开发验证：

```bash
npm install
npm test -- --runInBand
node scripts/e2e-smoke.js
```

可复算案例、历史时区和对照口径见 [测试案例](docs/TEST-CASES.md)；后续能力见 [路线图](docs/ROADMAP.md)；架构约束见本节上方说明。规则来源为第三方师承资料，不随本仓库分发；每条判据的适用范围写在对应技能的 `methodology.md` 内。

## 许可证

[MIT](LICENSE) - 可以免费下载、使用、修改和分发，请保留许可证声明。

第三方许可证及必要署名保留；发布门禁不能代替权利审查。见 [内容治理](docs/CONTENT-POLICY.md) 与 [发布审计](docs/RELEASE-AUDIT.md)。开发者可运行 `npm run audit:release` 核查实际安装包范围和必需许可证。
