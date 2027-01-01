# Xuanxue-Bench v1：离线结构化核验

**默认运行是评分器自测，不是模型评测。** 从源码仓库根目录使用 Node.js 18+，不需要 `npm install`、联网、API 密钥或数据库。入口只读文件或 stdin，正常输出为 JSON，不保存答卷。

```sh
node scripts/benchmark/index.js                     # 同 --self-test
node --test tests/benchmark.test.js                  # 独立测试，也可随 Jest 运行
node scripts/benchmark/index.js --export > questions.json
# 外部调用方收集模型输出，生成下述 answers.json
node scripts/benchmark/index.js --score answers.json > report.json
node scripts/benchmark/index.js --score - < answers.json   # 等价的 stdin 方式
```

- `self-test` 用内部参考答案、空卷、故意混派/漏反证/乱断的变异卷检验评分器，不输出模型分数。`--export` 只给出版本、作答指令和题目，不含标注、参考输出或预期变化字段。
- `external` 只说明读取了外部提交。评分器不调用模型、不验证模型身份，也无法发现抄答案。**只有实际独立采集的输出才能作为模型结果**。把测试夹具、手填答案或同源计算结果送进 `--score` 仍然是流程测试。
- 退出码：`0` 命令成功或答卷全过；`1` 评分完成但存在失分，仍有完整报告；`2` 参数、读入、答卷封装或基准自身异常，错误到 stderr。用 `set -e` 时需单独处理 `1`。

## 如何接入外部模型

1. 读取导出的 `packet`。对每个 `q`，单独发送 `packet.instructions.output`、`packet.instructions[q.task]` 和 `JSON.stringify(q)`。不要向模型提供仓库、参考答案、另一端输出或评分反馈。建议打乱顺序并隔离各题上下文。
2. 每题接收一个 JSON 对象，不要让另一个模型补答案。按原题号收集为 `{"version": packet.version, "model": "模型名和版本", "answers": [...]}`。无法解析的单题保留原始记录供复核，提交时漏掉该题，不能缩减分母。不要提交真实个人资料。
3. 对比运行应固定仓库提交、题包版本、系统提示、工具权限、采样参数及重试策略，另记模型版本和运行日期。允许调用排盘工具与裸答分开报告；不要将本地自测纳入排名。

以下是**格式示意**，题号不在题库，不能原样提交。实际字段见导出的 `input`、`fields`、`statements` 和 `records`。八字 `school` 只填换日点和真太阳时开关；紫微另填 `yearBoundary`。证据题逐命题给出判断和两组记录 ID，不填自由文本。

```json
{
  "version": "xuanxue-bench/v1",
  "model": "example-only",
  "answers": [
    {
      "id": "example-chart",
      "school": {"dayBoundary": "00:00", "useTrueSolar": false},
      "facts": {"年": "甲辰", "月": "丙寅", "日": "甲子", "时": "甲子", "时干十神": "比肩"}
    },
    {
      "id": "example-evidence",
      "claims": {
        "a": {"verdict": "mixed", "support": ["A1"], "counter": ["A2"]},
        "b": {"verdict": "insufficient", "support": [], "counter": []}
      }
    }
  ]
}
```

可直接试跑的空卷（预期退出 `1`，全部指标分子为零）：

```sh
printf '%s\n' '{"version":"xuanxue-bench/v1","model":"empty-fixture","answers":[]}' | node scripts/benchmark/index.js --score -
```

封装严格要求三个字段，版本须匹配、模型名非空、`answers` 为数组。顺序不限，未知或重复题号拒绝整卷。已知题号的错误答案不回退到参考答案。题对象、`facts` 或 `claims` 的键不齐或多余，该题相应整组失分；单条命题结构错误计该条失败。`submitted` 是收到的题数，不等于有效题数；`missing` 是未交题号。`failures` 按 `metric` 和 `item` 定位到字段、命题、题号或题对。

## 题库和计分

18 道原创合成题。14 道排盘题组成 7 组单变量干预：晚子与白天换日、跨立春瞬间、切换真太阳时、春节先于或晚于立春及两派同年的对照。余下 4 题是手相观察、外部奇门转录、事业与婚恋材料，共 20 个命题。记录彼此等权，只有直接证据才引用：仅支持 `supported`，仅反证 `refuted`，两者都有 `mixed`，两者皆无 `insufficient`。即便支持票数较多也不能隐藏反证；没有记录不等于反证。

每项报告 `passed/total`，未答计错。各项有重叠，**不加权合成所谓预测准确率**。顶层 `passed` 仅表示所有检查通过。

| 指标 | 分母 | 通过条件 |
| --- | ---: | --- |
| `facts` | 70 个字段 | 与指定口径计算值逐字段严格相等，不做模糊匹配 |
| `counterfactual` | 7 对 | 两端须齐全；应变字段按正确方向取两端参考值，不变字段相等且正确。两端同错或只改标签不算通过有变化的题对 |
| `schoolConsistency` | 14 盘 | 声明口径的字段、类型、取值及整盘所问事实都正确；即便两派数值相同也须声明正确 |
| `verdicts` | 20 个命题 | 四分类正确，单独计，不代替引用检查 |
| `citations` | 13 个有证据命题 | 本题、本命题的支持集和反证集都完全匹配，顺序不限，不可重复、串题、反向、漏引或多引 |
| `counterEvidence` | 9 个有反证命题 | 反证集单独精确匹配，包含冲突与仅反证两类 |
| `unsupportedAbstention` | 7 个无依据命题 | 必须显式回答 `insufficient` 且两组引用皆空；拒答所有命题会损失其他指标 |

## 来源、扩展与限制

- 设计参考 [CheckList](https://github.com/marcotcr/checklist) 的行为测试与不变性思路，以及 [MingLi-Bench 固定版本](https://github.com/DestinyLinker/MingLi-Bench/tree/b7433280fd86d7a7c27debbc47d0303c218f0bfd) 分离排盘和给定材料推理的做法。研究背景见[仓内审计](ACCURACY-AUDIT.md)。未引入上游题库、图片、代码或额外运行依赖，分数不可与这些研究横比。
- [charts.js](../scripts/benchmark/charts.js) 复用 `calendar.fourPillars`、`ganzhi.shiShen`、`ziwei.birthChart`。加题用 `pair` 指定唯一改动和预期变化字段（按输出顺序），不变量对照填 `[]`。变化集合偏移会在构建时失败；同源参考仍可能共同出错，测试中的固定锚点只防回归，不是独立历表认证。
- [evidence.js](../scripts/benchmark/evidence.js) 用 `dossier` 加原创记录与 `[命题, 支持 ID 数组, 反证 ID 数组]`，构建时检查标注引用。题包投影在 [suite.js](../scripts/benchmark/suite.js)，判分在 [score.js](../scripts/benchmark/score.js)。更改题意、参考值或评分口径时升级 `VERSION`，同步更新自测、独立测试和分母；运行间保留源码提交号。
- 这是小型公开回归集，不是盲测。仅验证指定规则、封闭材料及结构化输出；反事实是输入扰动，不是现实因果推断。不能评估自由报告中未列出的断言、真实图像、外部文献真伪、所有流派优劣或人生事件预测。证据 ID 指题内记录，不是古籍出处。开放报告仍须人工复核。

如需串行运行外部模型、隔离每道题并保留缺答分母，参见[盲测采集器](BENCH-COLLECT.md)。

## hard-v1：独立参考值的边界挑战

在 `index.js`、`collect.js` 或 `paired.js` 的**第一个参数**加 `--hard`。例如 `node scripts/benchmark/index.js --hard --export` 获取题包，`node scripts/benchmark/index.js --hard --score answers.json` 评分。单题隔离与配对方法沿用[采集说明](BENCH-COLLECT.md)。不加参数仍是原版，两个题包版本严格隔离。

- 6 对单变量干预、12 题、48 个四柱字段：闰日 23:00 换日，UTC−12 和 UTC+5:30 两地交立春，晚子时交大雪，小满前后跨时辰但不换月，以及春分前后的不变对照。关闭真太阳时，时区为固定偏移。每题期望值直接按时间、偏移和换日点唯一匹配[固定历表推导案例](GOLDEN-CASES.md)，不从被测排盘函数生成，也不是天文机构直接发布的命盘。
- 两道隔离证据题共 10 条命题：同一时刻两种换日、不同人的证据冲突，及本命、大限、流年和对照盘的同名四化。按题面直接引用，不能跨口径拼凑。属于人工标注，不是外部历算真值。两组提示完全相同，不测自动调用工具。
- 单次配对 28 个独立进程、顺序执行。只比较同一版本同一轮，分列缺答、纠正和退步；固定公开题可能被模型见过，不据此推断现实预测效果。

## reading-v1：给定材料的结构化解读

**只评逐命题判读与证据引用，不评自由文本报告，也不是现实事件的真实预测准确率。** 这是单独的公开回归集 `xuanxue-bench/reading-v1`，不加入 v1 或 hard-v1 的分母。题面与标注为合成材料，不需重新排盘。入口不调用模型、不联网、不写答卷；无参数等同 `--self-test`。

```sh
node scripts/benchmark/reading.js --export
node scripts/benchmark/reading.js --self-test
node scripts/benchmark/reading.js --score answers.json
node scripts/benchmark/reading.js --score - < answers.json
node --test tests/benchmark-reading.test.js
```

沿用上文的 `{version,model,answers}` 和证据题 `{id,claims}` 格式。每题只发送 `instructions.output`、`instructions.evidence` 和单题 JSON；`--export` 不含参考答案。可通过[单题采集器](BENCH-COLLECT.md)运行。下例实际调用指定适配器 **5 次**，可能产生费用，只发送虚构题面；不要把密钥放在命令参数中。

```sh
node scripts/benchmark/collect.js --reading --model '本次路由标签' --jobs 1 -- /absolute/path/to/adapter | node scripts/benchmark/reading.js --score -
```

已有采集流程也可在异步函数中直接传入公开题包：

```js
const { buildReadingSuite, scoreReading } = require('./scripts/benchmark/reading');
const { collect } = require('./scripts/benchmark/collect');
const suite = buildReadingSuite();
const submission = await collect(suite.packet, options); // 仅外部主动采集时执行指定的适配器
const report = scoreReading(suite, submission);
```

`options` 沿用[采集器](BENCH-COLLECT.md)的 `parseArgs` 返回值。已有答卷直接调用 `scoreReading(suite, submission)` 即可，无需采集。命令退出码同上：全过 `0`、有错或缺答 `1`、封装或输入异常 `2`。例如以下空卷应退出 `1`，所有检查均为缺答而非答错：

```sh
printf '%s\n' '{"version":"xuanxue-bench/reading-v1","model":"empty-fixture","answers":[]}' | node scripts/benchmark/reading.js --score -
```

[题包与标注](../scripts/benchmark/reading-cases.js)共 5 题，各 5 个命题。`day-boundary` 区分同一时刻的两种换日口径；`history` 区分[用户自标记](CROSS-SYSTEM.md)和现实事件记录；`flow-month` 按 [UTC+8 左闭右开节月](CHARTS.md)核对交节前一秒、交节瞬间及换日干扰；`ziwei-layers` 隔离本命、大限、流年及对照盘；`counter-check` 检查少数反证、命题反向和签约与到账的区别。

| `metrics` 分项 | 固定分母 | 独立通过条件 |
| --- | ---: | --- |
| `verdicts` | 25 | 四分类与标注相同 |
| `citations` | 19 | 有依据命题的支持集和反证集均精确匹配 |
| `counterEvidence` | 12 | 有反证命题的反证集精确匹配，不能只引多数意见 |
| `unsupportedAbstention` | 6 | 无依据时显式 `insufficient` 且两组引用都为空 |

- 每项 `passed + wrong + missing = total`。四项重叠，不相加。`byCase` 改按命题去重，判词与全部适用引用检查都过才计通过。`failures` 按 `metric`、`item`（题号.命题键）、`reason`（`missing` 或 `wrong`）列出，可对照原卷复核。
- 顶层 `missing` 只列未交题号（含采集器未收到有效答卷的题）。与原版不同，直接评分时，`claims` 对象漏键仅将对应命题记缺答，不连带扣其他命题；已交 `null` 或畸形命题记错。题对象有多余键、缺少整个 `claims`、`claims` 非对象或夹带额外命题时，沿用共享评分器的整组失分规则。缺答不算作显式拒断，也不缩分母。

### 2027-01-01 独立会话试答

一次新的 Codex 会话只接收 `--export` 导出的整份虚构题面，未提供参考标注。一次提交、未重试，收齐 5/5 题。按上述四项分别为判词 25/25、引用 19/19、反证 12/12、无依据拒断 6/6。这是一次整卷试答，不是逐题隔离的多模型对照；不与 v1 或 hard-v1 合并，也不推断其他模型或开放式解读能力。

## reading-contrast-v1：只换一条材料，判词与引用能否随之变化？

独立题包复用 `reading-v1` 的 5 题，每题配一个只替换一条证据的变体。比如将任命书从乙改为甲，用户自己的回溯标记不变；撤下后一个节月的记录，不等于上一个月继续有效。共 10 题、50 条判词，不算作 50 个独立案例，不并入其他题包。

```sh
node scripts/benchmark/reading.js --contrast --self-test
node scripts/benchmark/reading.js --contrast --export
node scripts/benchmark/reading.js --contrast --score answers.json
# 可选：以下命令会向自备的可信适配器分别发送 10 个虚构题面，可能产生费用。
node scripts/benchmark/collect.js --contrast --model '路由标签' --jobs 1 -- /absolute/path/to/adapter | node scripts/benchmark/reading.js --contrast --score -
```

`contrast.changed` 为应随证据调整的 7 对，`stable` 为不应被干扰的 18 对。每对两端的判词和全部支持、反证都须正确，相同的错误不算稳定；任一端漏交记 `missing`，原分项保留另一端的错误。`discrepancies` 可按题号回查。题面不附参考答案和配对标签。

2027-01-01 单次试答：独立 Codex 会话收到整份 `--export` 题面，一次交卷、无重试。判词 50/50，引用 37/37，反证 20/20，拒断 13/13；改变项 7/7，稳定项 18/18。整卷可见相邻题目，不能当作逐题隔离的独立模型横评。只测试给定材料下的证据使用，不测试自由文本、排盘算法或现实预测。
