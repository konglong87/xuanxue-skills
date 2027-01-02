<div align="center">

<h1>xuanxue-skills</h1>

<p><strong>让你的 AI Agent 读懂八字、紫微斗数、婚恋、事业财运、手相与奇门局盘</strong></p>

<p>
  简体中文 · <a href="README_EN.md">English</a> ·
  <a href="#30-秒开始">快速开始</a> ·
  <a href="#效果预览">效果预览</a> · <a href="#图表示例">更多图例</a> ·
  <a href="#当前能力">能力清单</a>
</p>

<p>
  <a href="https://github.com/konglong87/xuanxue-skills/blob/main/VERSION"><img alt="Version v0.11.0" src="https://img.shields.io/badge/version-v0.11.0-2563eb?style=flat-square"></a>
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

如果 Agent 不能执行终端命令，请按[手动安装](#手动安装)操作。

## 效果预览

> 排完八字后，请给我 2027 年的大运流年图和可以切换年份的页面。

下图来自虚构示例。深绿色选中 **2019–2028 丙午大运**，红框选中 **2027 丁未年**。点图可放大，实际切换年份请打开生成的 `index.html`。

<p align="center">
  <a href="docs/images/bazi.jpg"><img src="docs/images/bazi.jpg" alt="八字交互盘：四柱、八步大运及十年流年，选中 2027 丁未年" width="100%"></a>
</p>

[看手机、紫微和合盘示例](#图表示例) · [生成同款图表](#本地出图)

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

## 使用前准备

| 场景 | 最好提供什么 |
|---|---|
| 八字、紫微斗数、婚恋、事业财运 | 公历出生日期、尽量准确的出生时间、出生城市、性别；海外或历史出生记录最好补充当时的时区 |
| 手相 | 左右手分别拍摄，掌心朝上，自然光，画面清晰，不开美颜，不遮挡掌纹 |
| 奇门 | 可信 APP 已生成的完整局盘截图，或逐宫文字转录；本项目当前不自行起局 |

<details>
<summary>复制完整八字提问示例</summary>

```text
请根据我的出生资料，做一次完整的八字综合分析。
出生日期：1997-09-13
出生时间：23:26
出生地点：杭州（示例采用东经 120°、UTC+8，不校正真太阳时）
性别：男
重点想看：性格、婚恋、事业财运，以及 2027 年趋势
请列出换日、起运、旺衰和格局的不同流派结论，附大运流年图和交互页面。
```

资料不完整时，技能会一次问清缺少的信息，不会自行猜测出生时间或地点。

</details>

## 图表示例

以下是用虚构资料生成的结果，点击图片可放大。

### 只记得大概几点出生？

可以问：「我只知道晚上 22:40 到次日 00:30 之间出生，帮我比较可能的盘，不要取中点。」补齐日期、性别、经度和当时的时区偏移后，打开[出生时段对照页](docs/BIRTH-WINDOW.md)。示例分成三段，后两段主盘相同，但只有中间一段会因换日规则不同而改变。**时段长短不是概率。**

<p align="center">
  <a href="docs/images/birth-window.jpg"><img src="docs/images/birth-window.jpg" alt="跨午夜的三段候选与零点换日差异" width="100%"></a>
</p>

### 第一次看盘？先读这三句话

打开 `report.html`，先读「白话摘要、怎么读、下一步核对」。八字、事业、紫微和双人合盘都从本次计算中选出一个具体问题，方便你对照实际经历。再点右上角「打开交互盘」查看细节。

<p align="center">
  <a href="docs/images/summary.jpg"><img src="docs/images/summary.jpg" alt="八字报告首屏：白话摘要、阅读方法和核对问题，右侧是四柱详盘" width="100%"></a>
</p>

### 这条结论依据什么？

在八字 `report.html` 点「查看依据」，核对换日规则、日柱和十神。主盘和对照盘分开列出。开发者还可以用 [check-claims](docs/CHARTS.md) 重算并校验结构化引用，不能据此证明整段解读或现实预测。

<p align="center">
  <a href="docs/images/evidence.jpg"><img src="docs/images/evidence.jpg" alt="八字主盘结论展开后逐项核对日柱、时柱与十神" width="100%"></a>
</p>

### 选一个年份，看看和上一年有什么不同

打开八字或事业页的「人生阶段」，点下方任一年，上方就会显示对应的十年。示例中，**2026 年有 4 组关联，2027 年有 3 组**。少的是日柱与流年的六合，另外三组的关系也有变化。柱高和颜色只表示关联的柱对数，不是吉凶分数或事件概率。

<p align="center">
  <a href="docs/images/trend.jpg"><img src="docs/images/trend.jpg" alt="人生阶段：丙午大运的十年趋势、2027 年与上年的关系变化及八十年分布" width="100%"></a>
</p>

<details>
<summary>怎样留下自己的判断？展开看回溯标记</summary>

八字、事业和紫微页均可按年份、领域标记「支持、反例、混合、未知」。这些是个人判断，和命盘计算分栏显示。**刷新前点「导出标记」**，下次在「导入已有标记或对比版本」中粘贴 `history.json`，点「对比当前标记」。对比不覆盖现有记录。页面编辑不会改写原始报告。[查看导入规则](docs/CROSS-SYSTEM.md)

<p align="center">
  <a href="docs/images/history.jpg"><img src="docs/images/history.jpg" alt="离线回溯：按年份、领域添加标记，分别查看用户判断与命盘计算" width="100%"></a>
</p>

示例中，2022 年的事业标记从「支持」改为「混合」。这里比较的是个人判断的变化，不是预测命中率。

<p align="center">
  <a href="docs/images/history-compare.jpg"><img src="docs/images/history-compare.jpg" alt="从旧版到当前：记录新增、变更、移除和不变的明细" width="100%"></a>
</p>

</details>

### 手机上查流月、流日与历史记录

在八字或事业页选年份，点「流月与流日」，再选节令与流日。左图显示交节起止时间，右图把[用户自标记](docs/CROSS-SYSTEM.md)和命盘计算分开列出。点历史年份可以核对当年的依据。

<p align="center">
  <a href="docs/images/flow-mobile.jpg"><img src="docs/images/flow-mobile.jpg" alt="手机端：左边选择节令与流日，右边按年份核对用户标记和命盘计算" width="640"></a>
</p>

### 紫微十二宫与双人合盘

**左图**：点选宫位，核对本命、大限、流年的四化。**右图**：对照两人的四柱和五行，不给关系打分。合盘前请先征得双方同意。

<p align="center">
  <a href="docs/images/ziwei.jpg"><img src="docs/images/ziwei.jpg" alt="紫微斗数十二宫星盘，标出命宫、三方和对宫" width="54%"></a>
  <a href="docs/images/pair.jpg"><img src="docs/images/pair.jpg" alt="双人合盘：两人的四柱、日干关系和五行分布" width="41%"></a>
</p>

<details>
<summary>展开看长图：大运流年与事业财运</summary>

点「保存长图」把当前视图、十二节月和选中流日存成一张 PNG。下图分别选中立春与次年小寒。

<p align="center">
  <a href="docs/images/bazi-long.jpg"><img src="docs/images/bazi-long.jpg" alt="大运流年长图：2027 丁未年、十二节月与立春流日" width="46%"></a>
  <a href="docs/images/career-long.jpg"><img src="docs/images/career-long.jpg" alt="事业财运长图：十年复盘主题与次年小寒节月" width="46%"></a>
</p>

</details>

### 想分享图片，但不想公开命盘？

在交互页点「脱敏分享图」，本地保存 1080 × 1440 的 PNG。下图是四种实际导出效果：只保留固定插画、寄语和提问。**普通保存和长图仍含个人命盘。**

<p align="center">
  <a href="docs/images/share.jpg"><img src="docs/images/share.jpg" alt="八字、事业、紫微、合盘四种固定寄语卡，不含个人命盘" width="100%"></a>
</p>

### 本地出图

在源码根目录运行，输出目录必须是新目录。下例复现顶部主图，未附回溯标记。

```sh
printf '%s\n' '{"birthDate":"1997-09-13","birthTime":"23:26","longitude":120,"utcOffsetMinutes":480,"gender":"male","targetYear":2027,"options":{"useTrueSolar":false}}' | node scripts/agent-install/cli.js deliver --out ./chart-output/demo
```

打开 `chart-output/demo/`，按需要选择文件：

| 想做什么 | 打开哪个文件 |
|---|---|
| 切换大运、流年、换日或起运折算，查看[岁运依据](docs/BAZI-LAYERS.md) | `index.html` |
| 阅读、打印或复制固定口径的报告 | `report.html` 或 `report.md` |
| 直接看初始结果图 | `dayun.svg`、`natal.svg`、`life.svg`、`career.svg`、`long.svg` |

「人生阶段」展示八步大运的 80 个年份，颜色深浅表示有关联的柱对数量，不代表吉凶。点「事业财运」查看各年的复盘问题与代价。更多用法见[图表指南](docs/CHARTS.md)。

**隐私提醒**：图表在本地生成。图片不含回溯标记，但仍有四柱和虚岁；页面和报告会保留你提供的标记。`deliver` 只返回状态和路径，`chart` 还返回含输入的完整 JSON，请勿公开。

<details>
<summary>更多命令：事业、紫微、双人合盘、PDF 与跨体系核验</summary>

`birth.json` 使用上面的出生对象。`pair.json` 需包含 `personA`、`personB` 两个出生对象和共同的 `targetYear`。见[输入示例](docs/CHARTS.md)。

```sh
node scripts/agent-install/cli.js deliver --skill wealth-career --out ./chart-output/career < birth.json
node scripts/agent-install/cli.js deliver --skill ziwei --out ./chart-output/stars < birth.json
node scripts/agent-install/cli.js deliver --skill love-marriage --out ./chart-output/pair < pair.json
node scripts/agent-install/cli.js cross-check < birth.json
node scripts/agent-install/cli.js pdf --input "$PWD/chart-output/demo/report.html" --out "$PWD/chart-output/demo/report.pdf"
```

也可在 `deliver` 末尾加 `--pdf`，需要本机 Chrome 或 Chromium。检查 `pdf.status`；导出失败时仍可阅读 HTML、Markdown 和图片。`cross-check` 分别列出八字与紫微的口径和证据，不合并断语。

</details>

## 为什么不是普通提示词

- **代码计算**：模型先识别歧义、选择排盘口径并提出 `researchPlan`，共享计算内核执行计划、复算对照口径并做一致性校验；不让模型凭印象心算或覆盖结果。
- **流派并列**：遇到换日、起运、旺衰、格局和喜用等分歧时，同时展示方法、依据与结果。
- **现实核验**：把判读写成你可以结合现实检查的倾向和问题，不虚构已经发生的人生事件。
- **安全边界**：不保证收益，不断言必婚必离，不作医疗诊断，不把传统文化解释包装成确定事实。

## 请先了解这些边界

- 本项目用于中国传统术数文化研究与娱乐，不构成医疗、投资、职业、法律或其他专业建议。
- 出生资料、手掌照片和局盘由你选择的 Agent 宿主处理。本地出图会在指定目录保存报告和图片；宿主平台的数据政策仍然适用。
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
| `claude-code` | `experimental` | 已列出六个技能；本版受限实测八字时段出图，上版实测八字与紫微出图，未覆盖全部技能 |
| `codex` | `experimental` | 本机 CLI 发现六个已启用的项目技能；本版未验证模型自主调用 |
| `cursor` | `experimental` | 安装生命周期和运行探针通过；真实发现受测试机登录状态阻塞 |
| `trae` | `experimental` | 路径映射和安装生命周期通过；当前没有可用的 Trae 真机 |
| `workbuddy` | `experimental` | 已确认技能目录和导入逻辑；宿主内真实发现与调用仍待完成 |

在源码根目录运行 `node scripts/verify-hosts.js`，依次验证五种宿主的用户级和项目级安装、八字与紫微出图、时段对照、八字引用正反例、卸载。加 `--discover claude-code codex` 可调用已安装的本机 CLI 检查项目技能列表。两项均使用临时目录，不发起模型对话。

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

- 排盘核验：[383 条黄金案例及来源分级](docs/GOLDEN-CASES.md) · [200 年逐日历法核验](docs/CALENDAR-COMPARISON.md) · [各 2,400 例第三方排盘对照](docs/ORACLE-CHECKS.md) · [八字规则与反证](docs/BAZI-RULES.md) · [紫微限年对照](docs/ZIWEI-ADVANCED.md)
- 模型评测：[结构化判读与引用](docs/XUANXUE-BENCH.md) · [裸答与排盘辅助配对实测](docs/BENCH-COLLECT.md)。`npm run bench` 仅自测评分器，不是模型成绩或现实预测准确率。

紫微在换算日落入 2057-09-28 至 2057-10-27 的已知公农历分歧区间时提示复核，不擅自改盘。1917 年大雪、1927 年白露附近的八字也会提示核对交节。单证据对照评测同时检查「该变的判断是否改变」和「无关判断是否保持」。

开发验证：

```bash
npm install
npm test -- --runInBand
node scripts/e2e-smoke.js
node scripts/benchmark/reading.js --contrast --self-test
```

可复算案例、历史时区和对照口径见 [测试案例](docs/TEST-CASES.md)；后续能力见 [路线图](docs/ROADMAP.md)；架构约束见本节上方说明。规则来源为第三方师承资料，不随本仓库分发；每条判据的适用范围写在对应技能的 `methodology.md` 内。

## 许可证

[MIT](LICENSE) - 可以免费下载、使用、修改和分发，请保留许可证声明。

第三方许可证及必要署名保留；发布门禁不能代替权利审查。见 [内容治理](docs/CONTENT-POLICY.md) 与 [发布审计](docs/RELEASE-AUDIT.md)。开发者可运行 `npm run audit:release` 核查实际安装包范围和必需许可证。
