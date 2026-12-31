# AuraBot-TestBench

从双版本兼容性验证扩展到真实模型收发、工具联调和提示词实验。默认离线，测试工具不进入市场 ZIP。所有路径中的 QQ 联系人和消息均为合成数据，QQ 网关始终在本机模拟。真实模型模式会把测试提示词和工具定义发给模型服务商。

| 想核查什么 | 入口 | 实际执行范围 |
| --- | --- | --- |
| 两套宿主是否兼容 | `node runner.mjs --full` | 每版 30 个场景，模拟 SSE、OneBot，核验宿主工具表、执行结果、存档和外发动作 |
| 请求结构和开销有何差异 | `prompts.html`、`trace.html`、`diff.html` | 按来源着色、折叠长段、逐项背景与目标、事件链、跨版本差异和用量估算 |
| 模型如何回答相同输入 | `live.cmd 批次目录 --live --budget 2` | 独立发送录制输入，记录真实回复和调用意图，不执行模型所选工具 |
| 模型能否用工具完成对话 | 同上追加 `--chain` | 18 个聊天场景，由隔离宿主执行预期只读工具，模型读取结果续答，模拟网关验收多气泡 |
| 改提示词是否值得 | `--experiment week` 或 `--experiment novel` | 在旧版合成录制上比较条件，详见文末 |

### v1.0.3 验收结果

使用同一份[市场版 ZIP](../modules/meanwhile/README.md#versiontest) 在隔离副本中验收。模拟测试包含跨版本结构比对和工具表审计。真实模型仅接入无补丁宿主，QQ 网关全程模拟。

| AuraBot | 市场版模拟 | 加 01 | 加 01 + 02 | DeepSeek Flash 独立回放首轮 | 聊天联调首轮 |
| --- | ---: | ---: | ---: | ---: | --- |
| 1.3.4 | 30/30 | 31/31 | 32/32 | 72/78 | 15 完成、2 仅意图、1 中止 |
| 1.3.5 | 30/30 | 31/31 | 32/32 | 77/78 | 16 完成、2 仅意图 |

- 1.3.4 首轮有 6 条创作输出触及 512 token 上限。上限调至 2048 后，涉及的 5 个场景共 28 条回放全部符合剧本。群聊沉默后宿主另发记忆整理请求，超出联调脚本预期，单项复测完成。
- 1.3.5 使用 2048 token 上限。一次额外请求查询游戏宠物记忆，未发起投喂。两版各有 2 项只核验原生查询意图，未执行工具。
- 两版各 7 种补丁安装与还原组合通过，1.3.5 图文事务专项 6 项通过。试运行增强另做模块测试。

**面板权限回归**　模拟用例 `owner` 在聊天前通过宿主实际注册的处理函数检查 21 项断言，覆盖本机读写、非回环来源、Host、跨站提交、请求方法、JSON 格式、声明长度和实际分块大小、旧面板写入及拒绝后的状态。请求在进程内构造，未部署真实反向代理。

打包前可运行 `node runner.mjs --source` 和 `node runner.mjs --next --source`。末尾加 `owner` 只跑该用例。源码模式仅供原版宿主模拟，不能作为发布包摘要验证或付费联调输入。

关闭场景和禁用模块时，允许模型选择当轮提供的聊天历史、聊天搜索或记忆查询，只核验意图，不执行原生工具，也不计为完整联调。询问书名允许直接答出《纸船》，逐字引用仍须查阅正文。仅在首次请求前出现宿主超时时自动重试一次。

升级市场包后先重新录制。真实联调会校验 ZIP 摘要，旧批次只能用于独立回放。报告、账号配置和运行时文件不得随项目分发。

## 一键双版本验收

准备好下面两套运行环境和市场 ZIP 后，在本目录运行。

```powershell
node runner.mjs --full
```

依次运行两个未打补丁的宿主，分别执行审计，全部通过才比较请求次数、工具参数结构、断言和外发次数。任一环节失败均返回非零退出码。总览在 `reports/full-*/report.md`。运行期间请保持 ZIP、脚本和剧本不变。补丁、图文专项按下文单独执行。

每批的 `trace.html` 可离线展开事件，查看各次面板调用、模型请求、工具回传与模拟网关动作。原始证据保存在各用例的 `trace.jsonl`。报告含完整提示词和本机路径，请勿上传。`metrics.json` 分别统计请求数、消息和工具定义的体积，按 JSON 的 UTF-8 字节数除以 3 向上取整，便于观察量级。禁用与启用对照包括额外工具轮次，不能当作纯提示词开销或实际用量。

### 快速复测

```powershell
node runner.mjs --next chain week offline interrupt recover wake
```

| 剧本 | 核验范围 |
|---|---|
| chain | 同一进程内主人两轮查询、群聊和白名单私聊分别调用工具，随后切换人格再切回。完整审计检查私密标记是否出现在公开请求或发送动作中。 |
| week | 七天每天调用一次宿主登记的自主生活回调，唤醒概率 100%，模型选择胡思乱想。每天限一次，再手动尝试小说应被拒绝。手动写日记并重复提交，检查累计篇数和模型次数。 |
| wake | 手动小睡后快进一小时，通过状态接口推进生理引擎，检查退出睡眠且无日记或发言。 |
| offline | 完成活动后退出，七天后启动并检查历史，观察两秒内是否有补发或重复创作。 |
| interrupt | 模拟服务收到小说请求时在回复前直接结束进程，重启后重试，检查完成记录唯一。 |
| recover | 先返回格式错误的小说，随后立即重试有效结果。 |

虚拟时间仅在对应子进程内调整 Date，网络、超时和其他定时器仍走真实时间。week 识别模块 tasks.mjs 注册的首次延迟和周期回调，手动推进采样点，未连续执行一周的全部后台任务。若调度器路径或间隔变化，应检查注册点。剧本 JSON 配置轮次和天数，具体动作与业务断言在 bench.mjs。审计仅做确定性检查，不能判断自然语言中的所有矛盾。

## 人工核查提示词

打开批次目录的 prompts.html。左侧按场景、原文或工具名筛选请求，右侧按角色与【标题】跳转，中间按实际消息顺序阅读。多个内容块分开显示，system-reminder 保留原始角色，工具定义可逐项展开。标题仅用于导航，不推断注入来源。trace.html 的每个请求也可直接跳到对应原文。报告可能包含本机路径和完整上下文，请保留在本地。

## 开销与跨版本对照

每批报告列出主人私聊首轮与整段请求相对禁用模块的增量。重复项按同一剧本内完全相同的消息和工具定义累计，正常历史上下文也会重复。展开 trace.html 中的 request 查看每种角色和每个工具的估算，再查看原始消息。七天剧本的月度外推仅适用于每天一次选择、胡思乱想和日记，不能用来预测整个账号的账单。

完整对比会在后一个批次生成 `comparison.json`、`delta.json` 和 `diff.html`。需要比较同版本、不同 ZIP 或部分用例时可用下面的命令，仅生成可视化和开销差异，不作通过判定。

```powershell
node compare.mjs reports/batch-A reports/batch-B --visual
```

左右按剧本 ID 和请求序号对齐。时间、路径、随机标识保留原值。若某轮多出一次调用，后续请求可能错位。

## 离线回放

默认 Mock 自动将请求与 SSE 响应写入本地 trace.jsonl。以下示例中的批次目录均须换成实际名称。使用与录制时匹配的宿主版本，旧版省略 `--next`。

```powershell
node runner.mjs --next --replay reports/batch-B owner chain week interrupt
node --test offline.test.mjs
```

只使用本机可信的未打补丁成功用例。省略 ID 时回放整批。每次重新启动隔离宿主，在相同阶段按序回放录制的文本和工具参数，更新随机回复标识。原请求断言照常执行。角色顺序、工具定义、调用 ID 或响应数量不匹配时失败，不联网补全。签名有意忽略消息正文，文字差异用左右对照检查。支持 TestBench 单工具流式记录，不接受任意第三方录屏或多工具录制。回放会让隔离宿主执行剧本中的工具，勿使用他人提供的记录。

## 模型评估与离线复评

评估器独立于 runner。它可以从已通过的模拟批次中选择单次请求，比较模型输出与剧本预期。它不会启动 DSH、打开 QQ、调用返回的工具或将输出写回人格。选择器 `场景:序号` 从 1 开始，包含后台请求，具体顺序可查看 trace.html。

```powershell
node evaluate.mjs --preview reports/batch-B owner:1 group:1 --repeat=3
node evaluate.mjs --mock reports/batch-B owner:1 group:1 --repeat=3
node evaluate.mjs --rescore reports/evaluation-实际编号
```

- `--preview` 只写 inputs.json 并显示计划请求数。检查完整内容再决定是否提供给外部服务。程序替换常见 Windows 路径、回环端口和 UUID，无法保证识别所有敏感内容。只选用本地生成的虚构测试数据。
- `--mock` 用已录制答案检查评分流程。重复的模拟答案相同，不能据此评价真实模型。
- `--rescore` 读取已有 responses.jsonl，在新的 rescore 目录生成复评结果，不使用网络。
- 仅 `--live` 会产生外部请求和潜在费用。需在独立终端显式设置专用环境变量 `BENCH_LIVE_ENDPOINT`（完整 HTTPS Chat Completions 地址）、`BENCH_LIVE_MODEL`、`BENCH_LIVE_KEY`。不读取 DSH 配置。将预览命令中的 `--preview` 换成 `--live`，保持批次和选择器一致。每轮串行最多 20 次，每次最多 512 输出 Token，超时 45 秒，不跟随重定向，服务异常停止。输入长度受所选请求影响。
- report.md 统计每个样本的符合率，failures.json 保留偏离原因与原回答。服务提供 usage 时汇总有数据的输入和输出。检查范围为工具名称、数量、参数格式、查询类别、空响应和已知私密标记，语气、事实和创作品质需人工阅读。评估偏差不直接判定插件回归。
- 所有评估数据保存在 reports 下，可能含提示词、模型输出与环境信息，请勿提交。

## 启动

Windows，Python 3.12+、Node.js 24、系统 tar。先在项目根目录运行 `python scripts/build.py` 生成市场包，以下命令在本目录执行。旧版无需 npm install。首次准备从本机桌面安装包读取 DSH 运行文件，并校验项目同级目录 ../../AuraBot-v1.3.4/aurabot-1.3.4.tgz 的 SHA-256。仅使用可信本地安装包。

```powershell
python prepare.py "D:\Program Files\DeepSeek Harness\resources\app.asar"
node runner.mjs
```

已准备的环境只需第二条。请按实际安装位置替换 app.asar 路径。

默认执行全部用例，最多并行三个子进程。也可指定用例 ID，例如 `node runner.mjs owner group diary restart`，基础用例见 [cases.json](cases.json)，扩展剧本见 [stories.json](stories.json)。默认读取 ../dist/meanwhile-v1.0.3.zip。子进程以新的 reports/batch-*/用例ID 为工作目录、用户目录和数据根目录。DSH 和 AuraBot 使用独立路径，不复制桌面配置。两个服务只监听 127.0.0.1 的随机端口，运行环境需允许回环连接。子进程限制 Node TCP 连接到这两个端口，不提供系统级沙箱。不可用于运行不受信任的扩展。

## 新版与跨版本比较

在本目录使用 Node 24 和 npm。将 [AuraBot 1.3.5 官方 tgz](https://github.com/aureth-labs/dsh-aurabot/releases/download/v1.3.5/aurabot-1.3.5.tgz) 保存为 `.work/aurabot-1.3.5.tgz`。首次准备会核对官方 SHA-256 并在 `.work/runtime-next/dsh` 内安装锁定依赖，禁用安装脚本。准备时需要联网，运行用例只需回环。不要在验收运行中重新准备环境。

```powershell
New-Item -ItemType Directory -Force .work
curl.exe -fL https://github.com/aureth-labs/dsh-aurabot/releases/download/v1.3.5/aurabot-1.3.5.tgz -o .work/aurabot-1.3.5.tgz
python prepare-next.py
node runner.mjs --next
node compare.mjs reports/batch-旧编号 reports/batch-新编号
```

`--next` 放在用例名之前。两套环境分别存放，旧版继续使用 `.work/current`。比较命令要求两轮完整通过且 ZIP 哈希相同，自动执行两轮交叉审计，再按场景检查断言、发送及模型请求次数、每轮工具名和参数结构。差异写入新版批次的 comparison.json 并返回非零退出码，需人工判断差异原因。提示词按用例断言检查，时间、随机标签等不做全文比较。

## 可选宿主补丁验收

准备好两套环境、Git 和两个发行 ZIP 后运行。默认不打补丁，`--patch=1` 应用 01 全组（01a 至 01d），`--patch=2` 顺序应用 01 和 02。每批从增强 ZIP 取出补丁，仅操作 reports 下新建的宿主副本。没有安装试运行增强。

```powershell
node patch-check.mjs
node runner.mjs --patch=1
node runner.mjs --next --patch=1
node runner.mjs --patch=2
node runner.mjs --next --patch=2
node compare.mjs reports/batch-旧版01 reports/batch-新版01
node compare.mjs reports/batch-旧版叠加 reports/batch-新版叠加
```

- `patch-check.mjs` 可单独离线运行。两个版本分别单装五项，再检查 01 全组和全组加 02。按适用项检查补丁应用、语法、气泡间隔默认值及边界、目的引擎对主人和白名单好友的避让查询、逆序还原后的文件字节。叠加 02 时还检查普通语音与异常标签，以及跨聊天语气传递和白名单拦截。目的引擎和跨聊天专项使用模拟模块及发送接口。
- 每批保留 30 个标准用例。01 新增 `policy`，用测试监听器从真实请求中移除 joy_list，完整审计还会比对其他工具是否保留。02 再增 `tone`，在虚拟用户目录放置补丁版解析器，核对语气提示、工具参数、Breeze 收到的正文和演绎指令，并验证模拟网关收到 WAV 语音。模拟服务返回静音 PCM，不会启动本机 TTS。
- 比较时两组必须使用相同市场包、相同增强包和相同补丁组合。测试不覆盖桌面控件渲染、实际气泡延时、完整 DSH 继承工具、长期自主调度、音色质量或真实 QQ 投递。

## 核验与证据

退出码 0 表示本批所有用例通过。打开控制台输出目录的 report.md 查看汇总，results.json 保存逐项断言及工具名称。每个场景独立解包。restart、offline、interrupt 在同一临时存档中二次启动，分别检查活动与配置保留、离线恢复和中断重试。没有模拟写盘中途断电。

| 范围 | 验收内容 |
|---|---|
| 主人、白名单、群聊 | 按实际请求检查工具、规则和公开范围，分片返回工具参数，校验调用 ID、结果和网关回复目标 |
| 权限与去重 | 场景关闭、仅工具、模块禁用、重复消息、非白名单拒绝日志及 3.5 秒观察窗 |
| 个人活动 | 胡思乱想、短篇、错误格式、日记的独立请求不带工具和指定 QQ 规则，检查活动回忆与日记重复保护 |
| 原生联动 | 读取测试目录的 SQLite 自身事件，检查小说来源及关闭开关，切换人格核对日记，验证小睡和正式就寝 |
| 隐私 | 日记中植入虚构标记，检查群聊主请求不含该标记，限制读取原帖的参数范围 |

面板操作通过进程内请求调用宿主已注册的路由。为了确定性，测试关闭随机语音、自动贴图和消息合并。主回复要求回传本轮随机标识。模拟结果依赖当前版本文案，升级后先核实失败证据。

- trace.jsonl 按时间记录输入、模型请求、响应增量和网关动作。usage 为模拟值。
- console.log、aura/logs、sessions 分别保留控制台、宿主日志和 DSH 会话。超时请先确认允许回环通信。
- .work 与 reports 仅供本地使用，包含运行包、完整提示词和临时存档，请勿提交或公开。
- 启动时可能出现 GitHub 社区模块补装被阻止、会话改名服务缺失的告警。它们不参与本案例。

## 测试边界

旧版从桌面包提取 DSH 0.3.0-rc.4 服务并加载 AuraBot 1.3.4，新版从 npm 安装 DSH 0.4.0-rc.2 服务并加载 AuraBot 1.3.5，使用真实会话控制器、Agent Loop、工具注册与执行、llm-pi-ai 适配器及 Meanwhile 标准版。未修改安装目录或源码。

测试组合仅保留预设中的人格和时间插件，省去命令行、文件、搜索、长任务和压缩等继承能力。Web 路由在进程内分发，文件上传注册使用空实现。未启动桌面 UI，工具总数不代表桌面默认配置。用例覆盖模拟群聊。默认兼容测试不调用真实模型。真实 QQ 私聊与群聊收发、附件、记忆长期行为及完整桌面兼容性仍需另行验证。


完整批次结束后，可运行 node audit.mjs reports/batch-实际编号 交叉比对场景关闭与模块禁用、仅工具与完整模式的工具名单，并检查公开近况和关系提示。结果保存在该批次的 audit.json。

## 图文事务专项

新版准备后运行 `node artwork.mjs`。直接加载 1.3.5 发行包里的 scopeCoreForModule 和 createArtworkDelivery，使用临时图片、测试策略及模拟发送函数。结果写入 reports/artwork-*/results.json。独立于市场版 30 项，验证模块身份、目标、策略对象、相册路径、回执及预占结算次数，未启用真实目的引擎或网关。

`api.core.hub.deliverArtwork` 只供 purpose 使用，仅支持向主人私聊发送 daily 相册作品。Meanwhile 聊天图文仍应使用 sendSegments，并保留现有权限检查和冷却。QQ 空间继续使用 diary.post。接口将缺少回执视为未知，避免自动重发的设计值得保留。若宿主未来开放通用接口，需先按 status 区分 dry-run、unknown 和 sent，不能只看 ok。

参考 [官方 PR #755](https://github.com/aureth-labs/dsh-aurabot/pull/755) 和 1.3.5 发行包 src/core/modules.js、src/chat/artwork-delivery.js。

## 用 DSH 登录账号评估 Meanwhile

先用上面的 Mock 验收生成批次。双击 `live.cmd` 默认只离线估算最近一次通过的 30 场景市场版批次，不加载账号。建议明确指定批次，尤其在切换宿主版本后。以下路径替换为本机报告目录。

```powershell
.\live.cmd reports/batch-xxx --estimate-only
.\live.cmd reports/batch-xxx --mock --chain --case owner,group
.\live.cmd reports/batch-xxx --live --budget 1 --case owner,group --repeat 2
.\live.cmd reports/batch-xxx --live --budget 1 --chain --case owner,group
```

- **独立回放**逐条发送已录制、清理路径和随机标识后的消息与工具定义。多轮的后续输入沿用录制历史，模型提出的工具不会执行。没有模型请求的场景与故意中断的未完成请求跳过。可用 `--repeat 1..20`。
- **聊天联调**加 `--chain`，使用相同版本的隔离宿主和相同 SHA-256 的当前市场包。准备活动、小说和日记仍用剧本，聊天由模型回答。只允许剧本对应的只读查询 `life_recall` 和 `real_life_status`，由隔离宿主执行并回传，模拟 QQ 接收回复。工具或参数偏离、用量缺失等情况停止，不是任意工具自主运行。联调只跑一遍，需 PATH 的 node 为 24 或用 `BENCH_NODE24` 指定 Node 24 可执行文件。
- **运行环境**离线和模拟可直接用 Node 24 运行 `node live.mjs`。付费模式用 `live.cmd`，需要已登录的本机 DSH 和准备好的 `.work/runtime-next/dsh`，可用 `DSH_NODE_EXECUTABLE` 指定桌面程序路径。两版均使用新版 DSH 账号接口，关闭推理。仅在 `--live --budget 元` 且在终端输入 `YES` 或在 Windows 确认窗口选择“是”后才连接账号。已获授权的自动化可在 `--live --budget 元` 后明确加 `--yes` 代替交互确认。独立回放中达到输出上限的样本标记复核并继续，聊天联调会停止，避免执行不完整的工具参数。只选自己生成的合成测试数据，消息和工具定义将发给 DeepSeek。
- **费用**默认 `--model deepseek-flash`，也可选择 `deepseek-v4-pro`。`--max-tokens` 默认 512，长篇创作可调大。按本地单价与节假日快照估算，分别列出全缓存和无缓存、峰谷两档。预计输出每次 128 token 或更低的指定上限。每次发出前按高峰无缓存、输入估算加 25% 和最大输出检查剩余预算。已发生费用按请求开始时段与返回用量折算。分词误差、跨时段、价格变动或中断会影响结果，无法保证账单硬上限。
- **报告**在 `reports/account-*/index.html` 核查请求、回答、工具和费用，明细见同目录 `report.json`。偏离剧本需要人工判断，尤其是允许沉默或自由创作时。联调的宿主跟踪目录见 JSON 的 scenes 下各场景的 suite。报告仅供本地查看，不应提交。

### 阅读账号回放报告

每条卡片列出录制背景、当前步骤和核查目标。聊天中的测试 UUID 和模拟确认标识会在送入模型前清理，原始跟踪记录不变。七日剧本交替执行写小说与胡思乱想，核对次日提示词中小说的上次活动时间。旧录制批次沿用原历史，运行 `node runner.mjs --next week` 可生成新版七日样本。独立回放不把模型的选择写入下一天，不宜据此推断实际连续七天的活动分布。

### 并发运行

`live.cmd` 默认 3 路并发，使用 `--jobs 4` 调整，范围 1 到 6。独立回放按请求并发，聊天联调按场景并发，同一场景内按真实对话顺序等待工具返回。每个场景使用独立宿主、端口和数据目录。并发中的请求先预留峰值费用，用量返回后按实际估算替换。若预算不足或账号异常，停止分派并等待在途请求结束。工具偏离只停止该场景，其他场景继续。此时退出码为 1，查看报告中各场景状态。使用 `--jobs 1` 可串行排查。

### 提示词对照实验

在 v1.0.0 含兴趣分的七日批次后加 `--experiment week --repeat 2` 可比较候选顺序、兴趣分展示、换口味提示及近期降权。v1.0.0 完整批次可加 `--case novel,noMemory --experiment novel --repeat 2` 比较四种问法与四种摘要、工具说明组合。只适用于独立回放。默认仅估算费用，实际运行仍需付费确认。实验以活动分布和不同问题的查阅率为准，原剧本匹配率仅供参考。

聊天联调按最终模型回答计轮次，每个气泡检查目的地，最后一次发送后留出 9.5 秒等待同轮气泡，再切换场景。原版 1.3.x 的最长文本气泡间隔按打字时长、抖动和心情倍率合计约 8.8 秒，未覆盖额外倍率补丁。
