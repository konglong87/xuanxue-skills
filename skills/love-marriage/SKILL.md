---
name: love-marriage
description: Use when the user supplies 出生资料 and an explicit 婚恋问题 such as 姻缘、什么时候结婚、正缘、感情、复合、配偶、桃花、双人合盘、合婚 or 婚恋合盘图; an external 奇门局盘 is optional as 可选增强; not for 综合命理概览, 事业财运, or 手相 requests.
---

# 婚恋与情感判读

## 核心边界

默认走 `bazi` 的 `research` 研究流程：模型可以先提出换日、真太阳时和流派对照计划，再由 `../bazi/scripts/calculate.js`（通过 `bazi` 公共编排）执行并校验，随后调用 `../bazi/lib/analyze.js` 和 `core/ganzhi/domains.js` 的 `marriageSignals` 提取确定性关系信号；不重排四柱。报告中的四柱和时间校正只能逐字段引用 `bazi.calculation` / `bazi.alternateCalculation`，不得根据出生资料自行换算。脚本失败、返回非 `ready`、研究模式一致性校验失败或缺少四柱字段时必须停止判读并报告错误。若 `alternateCalculation` 非空，必须对另一派命盘再次独立调用，禁止把两派的日主、配偶宫或关系拼接。

运行资源必须从已安装本技能 `SKILL.md` 的真实路径解析，再定位同一安装包内的 `../bazi/`、`../qimen/`、`../_shared/` 与仓库 `core/`；不得依赖当前工作目录或 shell 工作目录。任一共享资源不可达时停止判读，不退化为模型心算。

奇门只接受 `qimen` 提供的外部 APP 或手工转录局盘，并调用 `../qimen/lib/chart.js` 校验。它是可选增强，不是出生资料报告的前置条件，也不自行起局。

交互页「脱敏分享图」只在本机生成固定插画和寄语，不含命盘。原图、长图、报告与对照图含个人信息，不能当作分享卡代发。

## 双人合盘与图页

仅限双人模式。有私有附件能力且用户未要求纯文字时，默认一次计算同时交付图文报告 `visuals.report`、交互盘 `visuals.page`、结果图 `visuals.image` 和文字版 `visuals.text`，核验后优先展示报告链接和图片。不要把完整 JSON 当作用户报告。若只需交付附件，不需要模型再判读，可用本技能绝对路径 `scripts/calculate.js --deliver "<新目录>"` 从 stdin 读取同一 JSON；成功只返回状态与路径。需要核对结构化证据时用 `--chart`，不重复排盘。静态报告以原始请求为准，避免把切换后的视图当作报告原始口径。

用户需要 PDF 时，在上述出图命令末尾加 `--pdf`。仅当 `pdf.status` 为 `ready` 才交付 `visuals.pdf`；否则说明未生成 PDF，仍交付已生成的离线报告和图片。不要上传命盘到第三方转换服务。

询问两个人的合婚、相处或婚恋合盘图时，先确认双方同意使用资料。用本技能 `lib/analyze.js` 的 `analyze({ personA, personB, targetYear })`，不要把两人合成一个八字，也不要让甲乙顺序代表性别。每一方独立传 `birthDate`（公历）、`birthTime`（当地民用时）、`longitude`、`utcOffsetMinutes` 或 `standardMeridian`、`gender`（male/female），可各设 `options.dayBoundary`（23:00 或 00:00）及 `options.useTrueSolar`。共同的 `targetYear` 写在顶层，省略时披露 `targetYearSource`，流年以立春为界。外部奇门局只用于单人流程，不能推定同一个局代表双方。

1. 只要出现 `personA` 或 `personB` 就走双人模式。缺一方也不回退单人；`needs_input` 时按 `questions` 一次问全，区分甲乙，不判读、不出图。只在 `ready` 且 `analysisContext.一致性校验` 双方均为 `passed` 时继续。
2. `variants` 首项是各自指定口径。按每项 `id`（甲/乙换日时刻）分别引用 `personA`、`personB` 的 `source`、`pillars`、`annual`、`warnings`、`marriageSignals`。一方有分歧列两组，双方有分歧列四组；每组独立读取完整命盘，不以另一派日柱替换原盘局部字段。
3. 在报告的八字婚恋信号段，先分列原局配偶星、夫妻宫和流年，再据 `compatibility.依据` 展示日主双向生克、互看十神、夫妻宫、四柱交互与五行对照。`core/ganzhi/compatibility.js` 逐对保留甲乙柱位和干支，十神表用仓内 `6tail/lunar-javascript` 交叉测试。合不等于化，数量不裁决旺衰，未见表内关系不能解释为不合。不计算匹配分数，不作命定断语。用 `toStandardReport(result)` 核对证据和安全边界，给一条双方各自能核验的问题。

4. v0.5.1 双人深度判读由 `lib/interaction.js` 统一生成。每个换日组合独立生成五类互动主题，包含互动主题、支持面、冲突面、核验问题、限制和依据路径。依据路径至少覆盖双方独立日主关系、夫妻宫日支、16 组甲乙柱位、甲看乙与乙看甲的十神互看、明五行对照。静态文字报告和离线交互页都读取同一份 `variant.interaction`，不得在输出层重新推导或合并换日组合。

5. 深度判读中的支持面与冲突面都只是现实核验入口。不得输出匹配分、必婚、必离、第三者、控制他人或由单个关系直接推出事件的结论。限制必须和主题一起呈现，换日组合之间不得借用日柱、日支、十神或柱位关系。
6. 宿主能交付私有附件且用户未要求纯文字时，从 stdin 输入双方 JSON，调用 `node "<absolute-love-marriage-skill-directory>/scripts/calculate.js" --chart "<新的私有目录>"`；纯文本时省略 `--chart` 和目录。只在文件实际存在时交付 `visuals.page`（离线 `index.html`，分别切换换日、点选交互矩阵、按当前组合保存 PNG）和 `visuals.image`（首组静态 `pair.svg`）。图页不写入原始出生资料，但四柱仍属个人信息，未经同意不要公开转发。

## 单人执行流程

单人只按 `analysisContext.报告契约.章节` 输出本人信号和可选奇门增强。不得输出“双人互动主题”、甲乙互看或合盘附件，也不要为缺少的另一方补写占位内容。

1. 一次性收齐 `bazi` 所需出生字段；目标年未给时沿用 `bazi` 技能边界注入并披露来源。
2. 调用本技能 `lib/analyze.js`。`status: needs_input` 时原样展示全部补充问题并停止。
3. `status: ready` 且 `bazi.analysisContext.研究模式.一致性校验.status` 为 `passed` 时，分别引用 `marriageSignals` 与 `alternateMarriageSignals`，按 [methodology.md](methodology.md) 组织八字侧证据；每个结论绑定 `bazi.analysisContext.研究模式.证据包` 中的来源。
4. `qimenEnhancement.status: ready` 时追加盘面观察；`degraded` 时只展示错误清单和八字侧概览；`not_provided` 时照常交付八字侧概览。
5. 严格按 [templates/report.md](templates/report.md) 输出，并原样渲染 `REPORT_CONTRACT.evidenceRules`、`REPORT_CONTRACT.redlines` 与 `REPORT_CONTRACT.disclaimer`。

当 `alternateCalculation` 非空且 `qimenEnhancement.status: ready` 时，主派必须按自身 `dayBoundary` 和日干渲染 `干合宫位`，另一派必须按自身 `dayBoundary` 和日干渲染 `另一派干合宫位`；禁止跨派拼接，不得遗漏任一派。

`qimenEnhancement.status: ready` 时还必须原样应用 `qimenEnhancement.共享安全契约.evidenceRules` 与 `qimenEnhancement.共享安全契约.redlines`。免责声明可以与婚恋免责声明去重，但不能只应用 `REPORT_CONTRACT`。

## 路由边界

1. 只给出生资料、没有具体领域问题，转 `bazi`，本技能不抢综合概览。
2. 给出生资料并明确询问某一领域，转对应领域技能；明确婚恋问题才进入本技能。
3. 同时明确问事业与婚恋两个领域，转 `bazi` 输出概览，并说明可再分别进入两个领域技能深入。
4. 用户显式点名技能时覆盖自动判断，但不覆盖输入与安全边界。
5. 信息不足时一次性追问全部缺失项后停止，不猜测、不用常识补造。

事业、跳槽、创业、财运、求财、升职或生意问题转 `wealth-career`；手掌照片转 `palm`。

## 来源与安全唯一入口

桃花、红鸾与天喜使用传统查表口径，并以 [cantian-ai/bazi-mcp 固定提交](https://github.com/cantian-ai/bazi-mcp/blob/d5af26b043ac4ca62ef832179f700148285688e3/src/lib/god.ts) 作外部开源交叉验证。仓内无一手古籍页码，因此不把该表冒充师承资料的流派裁决。

安全文本来自 `lib/analyze.js` 的 `REPORT_CONTRACT`；当 `qimenEnhancement.status: ready` 时，同时来自 `qimenEnhancement.共享安全契约`。其中婚恋 `disclaimer` 由 `disclaimerFor('婚恋')` 生成，技能正文不维护同义副本。
