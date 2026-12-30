# 单题盲测采集

只在源码检出目录运行。先试 `npm run bench` 检查本地评分器，再决定是否调用真实模型。`collect` 会调用你指定的可执行文件 **18 次**，可能产生费用；默认单并发，上限 2。CI 只用模拟进程，不会请求模型。

```sh
# adapter 接收 UTF-8 stdin，stdout 只写一个与题号匹配的 JSON 对象。请用可信的、禁止工具调用的适配器。
node scripts/benchmark/collect.js --model '<模型与配置说明>' --jobs 1 --timeout 90000 -- /absolute/path/to/adapter > answers.json
node scripts/benchmark/index.js --score answers.json > score.json
```

通过 `npm run --silent bench:collect -- --model ... -- ...` 也可调用。每题使用独立空临时目录、独立进程，仅输入公开题面和该类型作答规范。相对路径的可执行文件按启动目录解析，适配器的其他文件参数请用绝对路径。使用调用者的环境，没有 shell 拼接；**临时目录不是安全沙箱**，不运行陌生适配器，不提供读仓库或调用工具权限，不在参数中写密钥。仅使用仓内虚构用例。

`--timeout` 是每题毫秒数，默认 60000。每题标准输出和错误流合计最多 64 KiB。题号不匹配、额外字段、代码围栏、非 JSON、进程失败、超时或超量均按缺答处理；stderr 只列题号与错误分类。缺答不缩减分母。采集成功不等于满分，务必查看 `--score` 的 `submitted`、`missing` 和逐项错误。评分退出码 1 表示存在失分。

记录采集日期、提交、适配器、实际可观察的模型名、是否允许工具和重试策略。代理路由名不等于可独立验证的底层模型身份。原始答卷、进程日志均不提交。题库和数值参考口径见 [Xuanxue-Bench](XUANXUE-BENCH.md)。
