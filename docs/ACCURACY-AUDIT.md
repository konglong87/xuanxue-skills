# 交节、起运与技能验收记录 · 0.3.2

2026-12-30，基线 `origin/main@ad30603`。对照只验证给定口径的计算和报告行为，不验证现实事件预测。没有引入新的运行时依赖或替换第三方历法。

## 先复现，再改规则

基线 `npm run test:ci`：61 套、987 项 Jest、68 项 smoke 及打包审计通过。但 59 条 BaziGo 四柱对照关闭了真太阳时，73 条大运对照直接提供算法墙钟，均不能证明出生地时钟换算正确。紫微 52 条数值样本也不覆盖真太阳时。

| 检查 | 修复前 | 0.3.2 对应行为 |
|---|---|---|
| P0：交节矩阵 | 384 个临界组合中 180 个年、月或大运方向不符 | 0 个不符。只衡量指定时间点，不能外推总体错误率 |
| P0：立春后 2024-02-04 16:30 UTC+8，东经 120°，男，开启真太阳时 | 癸卯、乙丑、逆排甲子 | 甲辰、丙寅、顺排丁卯；地方参考时间仍为 16:15:55 |
| P0：同一瞬间 08:30 UTC+0、经度 0° | 八字与按立春换年的紫微错年 | 八字、婚恋、事业财运及紫微立春口径同年；并不要求各地日时柱相同 |
| P1：目标年未指定，宿主同一 `2024-02-04T08:30:00Z` | 上海 2024、纽约和 UTC 2023 | 均为 2024；显式 `targetYear` 仍优先 |
| P1：`options.useTrueSolr=false` | 静默走默认真太阳时 | CLI 非零退出、无默认盘；领域入口也拒绝。合法的未完成输入保留 `input.options` |
| P0：仅提交手相观察、无报告 | 标准报告可返回 ready 和内部观察 | 未校验报告返回 needs_input，不回退内部观察。不是图像识别验收 |

**基准与限制。** 人工查看香港天文台 [2024 年 2 月月历](https://www.hko.gov.hk/en/gts/astron2024/files/2024cal02.pdf) 及同系列 01–12 月的节气栏，取每月的「节」，不取中气。历表只到分钟；用前后各一分钟、8 个偏移（含 +05:45、-12 和 +14）、真太阳时开关做 12×2×8×2 笛卡尔积。月柱期望按五虎遁单列，非天文台对术数规则背书。秒级 16:27:06/07/08 测试只锁定内联历表边界。新增测试见 [交节矩阵](../core/calendar/__tests__/term-clock.test.js)、[输入契约](../skills/bazi/__tests__/input-contract.test.js)。

### 时间语义与升级注意事项

1. `birthTimeContext` 从出生地墙钟和当时偏移得到绝对瞬间，映射到固定 UTC+8 历表。它不是带历史夏令时的 `Asia/Shanghai`。八字年、月和紫微立春年界使用该钟。春节年界、闰月同月、23/00 换日不是本次调整对象。
2. 真太阳时只作用于地方参考日、时。两种起运折算均在历表时钟上求差；起运公历和出生年按出生地原始民用日期加算，避免时区换算跨年改变虚岁。直接调用 `luckCycles({datetime})` 仍假定传入节气钟。`ganzhiYearOf(Date)` 接受绝对瞬间，`ganzhiYearOf(parseCivilDateTime(...))` 接受固定 UTC+8 墙钟。原有 `fourPillars(Date)` 保留当地字段语义，外部出生资料应优先用字符串入口。
3. 可选 `timeZone` 通过 Node Intl 将绝对瞬间反算为当地墙钟，检查跳时、夏令时和历史偏移。它不替代 `utcOffsetMinutes` 或 `standardMeridian`，也不从城市名猜测偏移。重叠时间必须提供实际偏移；跨日期变更线优先给偏移。历史数据受运行时 ICU/tzdata 版本影响。
4. 八字参数改为白名单，业务备注不要塞进排盘 JSON。婚恋和事业的 `qimen` 仍由领域层单独接收。以前保存的海外盘和临界盘建议用原始出生资料重新生成，不要混用旧的起运日期。参见 [旧案例更正](TEST-CASES.md)。

## 开源实现与对照独立性

按 2026-12-30 远端提交记录。下表区分源码、依赖声明和说明文档，未声称实跑所有仓库；仅借鉴验证方法，不分发外部代码、题库、课程或图片。

| 上游与核验位置 | 发现及决策 |
|---|---|
| [Renhuai123/ziwei-doushu · 1ade4e5](https://github.com/Renhuai123/ziwei-doushu/blob/1ade4e531ec42f87ac2d0180561d6c2e7c1bddbc/lib/ziwei/algorithm.ts) | 排盘调用 iztro；研究其时间入口、晚子和闰月回归，不将它与 iztro 计作两个独立基准。参考 #45、#112、#121。 |
| [SylarLong/iztro · 3510ef3](https://github.com/SylarLong/iztro/blob/3510ef347cbe72396ef7c1cfbab596cc58fde5eb/src/astro/astro.ts) | 关注 #314 晚子跨月与 #320 闰月三十。日期及时辰索引入口不能验证出生地点校正。 |
| [jinchenma94/bazi-skill · de259a6](https://github.com/jinchenma94/bazi-skill/blob/de259a6e715e47899ac6cb9f5867be6ed9e3a5c3/scripts/pai_pan.py) | 独立 Python 天文路径，但固定北京时间。其自测 11 条通过，另复现 #28 农历二月三十被拒。不能用来裁决海外排盘和起运。 |
| [6tail/lunar-javascript · ea2a470](https://github.com/6tail/lunar-javascript/blob/ea2a470f5441a3970b760e40f398531e21341096/package.json) | 远端 1.8.3 与项目内联 1.7.7 分开，升级需另测，未替换供应商文件。 |
| [china-testing/bazi · 33b1835](https://github.com/china-testing/bazi/blob/33b18354d5407727640e545c3aaec0efb4bf5282/bazi.py) | 入口依赖 lunar_python。适合对比干支关系，不将同系列历法结果视为独立天文证据。 |
| [hhszzzz/taibu · 4b2a51a](https://github.com/hhszzzz/taibu/blob/4b2a51a97390179ebe219ecbfb6646047b8aaba4/package.json) | 同时依赖 iztro 和 lunar-javascript；参考工具路由，不按工具数量投票。 |
| [Brhiza/mingyu · cfbe32e](https://github.com/Brhiza/mingyu/blob/cfbe32eb160552049a150f1701e84c6a8b2332a1/package.json) | 依赖与说明区分天文层和 tyme4ts。后续先评估高精度太阳时参考，暂不引入整套运行时。 |
| [DestinyLinker/MingLi-Bench · b743328](https://github.com/DestinyLinker/MingLi-Bench/tree/b7433280fd86d7a7c27debbc47d0303c218f0bfd) | 研究预排盘与裸题对照；160 道选择题的准确率不能代表开放报告质量。 |
| [FANzR-arch/Numerologist_skills · cf1f2ea](https://github.com/FANzR-arch/Numerologist_skills/tree/cf1f2ea122a64aa84978f8b076eb8ee4536a435f) | 参考共享时间内核与回归；#11 提示方向类错误。保留本项目只接外部奇门盘的边界。 |
| [qianye-wuyu/yueyuan-bazi · 723b73c](https://github.com/qianye-wuyu/yueyuan-bazi/blob/723b73cb4f21eda2b8e75aeadba680c198c72dc6/SKILL.md) | 规则分层、竞争假设、反例可作为报告评测项，不移植文本。 |
| [stanGSA/ZhiMing · 3122def](https://github.com/stanGSA/ZhiMing/blob/3122defa20e9962f7647448c2fcd812e0a073de7/pyproject.toml) | 依赖 lunar-python，说明文档提供版本化知识库思路；先做字段与证据关联，暂不增加数据库。 |

### 紫微重算

在隔离副本中重算 `ad30603` 的 52 个样本。临时生成器只把 `scripts/gen-ziwei-golden.js` 的版本限定从 2.6.1 切至 2.7.1；固定 `iztro@2.7.1`、`lunar-lite@0.2.9`、`lunar-typescript@1.9.1`、`dayjs@1.11.23`、`i18next@26.7.2`，UTC，Node 25.4。离线重算后的 cases 与原始样本逐字段一致（624 宫、1,144 个共享星曜位置、208 项四化、624 组大限）。`JSON.stringify(cases)` 的 SHA-256 为 `843bbd2e358978aee6af24fb866c0e85ac368f718b0696b1fdbfea3bdf7241be`。

对照限于春节换年、`fixLeap=false`、关闭真太阳时、晚子已指定目标日期。没有用新版覆盖旧样本。此结果不证明跨日预处理或非默认流派正确。

## 0.3.2 审计时的待办与后续进展

0.3.3 复核：下表前四项已处理。见[太阳时精度](SOLAR-PRECISION.md)、`skills/palm` 的双向引用回归、`skills/qimen` 的槽位补录及 `tests/report-contract.test.js` 的领域投影验收。最后一项保留为[历表差异](CALENDAR-COMPARISON.md)，不覆盖原始算法。

| 优先级 | 复现依据 | 下一步 |
|---|---|---|
| P1 真太阳时临界误差 | UTC+8、东经 120°，2017-08-21 23:03，本项目 23:00:18，对照近似法 22:59:33；会跨闰六月末。2024-12-31 23:03 也有相反方向的分歧 | 用独立高精度均时差验证并明确误差带，不将另一近似式当真值 |
| P1 手相证据 | 单手事业线 `faint + continuous` 可同时触发优势与风险，证据重复规则却禁止双向使用 | 先约定是否允许双向引用同一证据，再枚举规则可满足性 |
| P1 奇门补录 | 第四宫方向改为 unreadable 后补交正确完整九宫，按方向合并可能出现第十宫 | 区分整盘替换与单槽补录，禁止自动猜方向 |
| P1 婚恋与事业标准报告 | 不提供、完整、缺一宫三种奇门输入，分析状态不同，但各自标准报告相同 | 仅投影确认字段与降级状态，不把审计原文送给模型 |
| P2 历表分歧 | 2057-09-28 内联库为八月三十，[天文台历表](https://www.hko.gov.hk/tc/gts/time/calendar/pdf/files/2057.pdf) 为九月初一 | [机构说明](https://www.hko.gov.hk/en/gts/time/conversion.htm) 列为近午夜敏感日期；不硬编码单日修正 |

**复核路径**：`npm run test:ci`；再将旧版与当前版分别安装到同一个隔离项目，使用同一输入逐版运行 `verify` 和实际入口。Codex app-server `skills/list` 已发现 6 个项目技能，按返回路径分别执行八字和紫微脚本均 ready。`codex exec` 未登录，不能据此认定模型已自动调用。没有本轮带人工标注的授权掌图及奇门 APP 截图；合成观察契约通过不等于视觉验收通过。详见 [宿主证据](agent-compatibility.json)。
