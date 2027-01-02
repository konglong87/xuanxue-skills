---
name: wealth-career
description: Use when the user supplies 出生日期 and 出生时间 and explicitly asks about 事业、财运、工作、赚钱、跳槽、创业、求财、生意 or 升职; an external 奇门局盘 is optional as 可选增强; not for 综合命理, 婚恋, 手相, or 奇门起局 requests.
---

# 事业财运判读

## 核心边界

默认走 `bazi` 的 `research` 研究流程：模型可以先提出换日、真太阳时和流派对照计划，再由 `../bazi/scripts/calculate.js`（通过 `bazi` 公共编排）执行并校验，随后调用 `../bazi/lib/analyze.js` 和 `core/ganzhi` 公共入口的 `tenGodStructure`。本技能只组装已有命盘和确定性十神位置，不直接调用历法内核，不重复排盘。报告中的四柱和时间校正只能逐字段引用 `bazi.calculation` / `bazi.alternateCalculation`，不得根据出生资料自行换算；脚本失败、返回非 `ready`、研究模式一致性校验失败或缺少四柱字段时必须停止判读并报告错误。奇门只接受用户提供的外部 APP 或手工转录盘，并交给 `../qimen/lib/chart.js` 的 `normalizeChart`；本技能不自行起局。

运行资源必须从已安装本技能 `SKILL.md` 的真实路径解析，再定位同一安装包内的 `../bazi/`、`../qimen/`、`../_shared/` 与仓库 `core/`；不得依赖当前工作目录或 shell 工作目录。任一共享资源不可达时停止判读，不退化为模型心算。

交互页「脱敏分享图」只在本机生成固定插画和寄语，不含命盘。原图、长图、报告与对照图含个人信息，不能当作分享卡代发。

## 图文交付

需要专题图片时，从本技能真实目录运行 `node scripts/calculate.js --deliver "<新目录>"`，通过 stdin 传同一份 JSON；要保留完整判读数据改用 `--chart`，无参数仅计算。`visuals.image` 是当前十年事业财运图，`visuals.life` 是八步大运关系分布，`visuals.page` 可切换年份、换日与折算，`visuals.report`、`visuals.text` 为固定口径的报告。专题图仅使用通过校验的八字，按岁干十神提供核验问题，不含外部奇门盘；用户要求奇门增强时仍须另按下述流程核对完整 JSON。不要把柱对数量或颜色解释成吉凶、收益率或职业等级。

流月见 `bazi.flowCalendar.months`，按固定 UTC+8 交节。需要长图时交付实际存在的 `visuals.long`，交互页可另选节月、流日后保存长图。「人生阶段」十年趋势只统计流年关联柱对数，不代表吉凶或概率，每运首年不跨运比较。页面标记仅暂存，刷新前请导出 `history.json`；导入会替换全部标记，不改写静态报告。可选 `history.checks` 仅作用户自标记，不能把命盘关系当作已验证的职业事件。

用户需要 PDF 时，在上述出图命令末尾加 `--pdf`。仅当 `pdf.status` 为 `ready` 才交付 `visuals.pdf`；否则说明未生成 PDF，仍交付已生成的离线报告和图片。不要上传命盘到第三方转换服务。

## 执行流程

1. 一次性收齐 `bazi` 所需出生字段。`status: needs_input` 时原样展示全部补充问题并停止。
2. `status: ready` 且 `bazi.analysisContext.研究模式.一致性校验.status` 为 `passed` 时，分别使用 `wealthCareerSignals` 与 `alternateWealthCareerSignals`；每个结论绑定 `bazi.analysisContext.研究模式.证据包` 中的来源。若 `alternateCalculation` 非空，换日两派必须各自从对应完整命盘生成信号，不得跨派拼接。
3. 同时展示 `visibleOnly` 和 `allPositions`，只谈位置、数量和是否出现；不得用计数裁决旺衰、等级、收入或职业结果。
4. `qimenEnhancement.status: ready` 时追加外部盘观察；每宫一次预计算共享 `同宫标记摘要表`，表项只含安全枚举 `名称` 与稳定 `provenanceRef`。每个 observation 只带常量大小的 `count + summaryRef`，标记 observation 再带 `excludedRef`；报告按 `summaryRef` 查表并排除自身，不嵌套复制标记 DTO。`errors` 非空导致 `degraded` 时只展示有界错误并继续八字报告；`not_provided` 时正常交付八字报告。
5. 按 [methodology.md](methodology.md) 和 [templates/report.md](templates/report.md) 输出，并原样应用 `REPORT_CONTRACT.evidenceRules`、`REPORT_CONTRACT.redlines` 与 `REPORT_CONTRACT.disclaimer`。

当 `qimenEnhancement.status: ready` 时，还要原样应用 `qimenEnhancement.共享安全契约.evidenceRules`、`qimenEnhancement.共享安全契约.redlines` 和其免责声明。两份免责声明可去重，但不能只应用财经 `REPORT_CONTRACT`。

## 路由边界

1. 只给出生资料、没有具体领域问题，转 `bazi`，本技能不抢综合命理概览。
2. 给出生资料并明确询问某一领域，转对应领域技能；明确事业财运问题才进入本技能。
3. 同时明确问事业与婚恋两个领域，转 `bazi` 输出概览，再按用户后续选择分别深入。
4. 用户显式点名技能时覆盖自动判断，但不覆盖输入要求、证据边界与安全边界。
5. 信息不足时一次性追问全部缺失项后停止，不猜测、不用常识补造。

婚姻、姻缘、感情、复合或配偶问题转 `love-marriage`；手掌照片转 `palm`；只给外部奇门局盘且要求看局转 `qimen`。

## 来源与安全唯一入口

职业组合来自师承资料的十神组合赛道表。资料中的等级化修辞不进入事实字段，命中只表示指定十神条件同时出现，不等于确定天赋或必然适职。

财经安全文本由代码中的 `disclaimerFor('财经')`、`REPORT_CONTRACT.evidenceRules` 与 `REPORT_CONTRACT.redlines` 统一提供，技能正文不维护同义副本。`qimenEnhancement.status: ready` 时同时使用隔离的奇门共享安全快照。
