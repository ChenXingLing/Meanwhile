# AuraBot-TestBench

双版本验收共用 22 个独立用例。通过 OneBot v11 正向 WebSocket 输入虚构消息，用本地 OpenAI Chat Completions SSE 服务指定一次工具调用。无真实 QQ、模型密钥或付费请求。

## 启动

Windows，Python 3.12+、Node.js 24、系统 tar。先在项目根目录运行 `python scripts/build.py` 生成市场包，以下命令在本目录执行。旧版无需 npm install。首次准备从本机桌面安装包读取 DSH 运行文件，并校验项目同级目录 ../../AuraBot-v1.3.4/aurabot-1.3.4.tgz 的 SHA-256。仅使用可信本地安装包。

```powershell
python prepare.py "D:\Program Files\DeepSeek Harness\resources\app.asar"
node runner.mjs
```

已准备的环境只需第二条。请按实际安装位置替换 app.asar 路径。

默认执行全部用例，最多并行三个子进程。也可指定用例 ID，例如 `node runner.mjs owner group diary restart`，完整列表见 [cases.json](cases.json)。每轮读取 ../dist/meanwhile-v1.0.0.zip。子进程以新的 reports/batch-*/用例ID 为工作目录、用户目录和数据根目录。DSH 和 AuraBot 使用独立路径，不复制桌面配置。两个服务只监听 127.0.0.1 的随机端口，运行环境需允许回环连接。子进程限制 Node TCP 连接到这两个端口，不提供系统级沙箱。不可用于运行不受信任的扩展。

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
- 每批保留 22 个标准用例。01 新增 `policy`，用测试监听器从真实请求中移除 joy_list，完整审计还会比对其他工具是否保留。02 再增 `tone`，在虚拟用户目录放置补丁版解析器，核对语气提示、工具参数、Breeze 收到的正文和演绎指令，并验证模拟网关收到 WAV 语音。模拟服务返回静音 PCM，不会启动本机 TTS。
- 比较时两组必须使用相同市场包、相同增强包和相同补丁组合。测试不覆盖桌面控件渲染、实际气泡延时、完整 DSH 继承工具、长期自主调度、音色质量或真实 QQ 投递。

## 核验与证据

退出码 0 表示本批所有用例通过。打开控制台输出目录的 report.md 查看汇总，results.json 保存逐项断言及工具名称。每个场景独立解包。仅 restart 在同一临时存档中二次启动，先保存配置、完成活动并直接退出进程，再检查模式和活动回忆。没有模拟写盘中途断电。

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

测试组合仅保留预设中的人格和时间插件，省去命令行、文件、搜索、长任务和压缩等继承能力。Web 路由在进程内分发，文件上传注册使用空实现。未启动桌面 UI，工具总数不代表桌面默认配置。用例覆盖模拟群聊。真实 QQ 私聊与群聊收发、附件、真实模型自主选择、记忆长期行为及完整桌面兼容性均未验证。


完整批次结束后，可运行 node audit.mjs reports/batch-实际编号 交叉比对场景关闭与模块禁用、仅工具与完整模式的工具名单，并检查公开近况和关系提示。结果保存在该批次的 audit.json。

## 图文事务专项

新版准备后运行 `node artwork.mjs`。直接加载 1.3.5 发行包里的 scopeCoreForModule 和 createArtworkDelivery，使用临时图片、测试策略及模拟发送函数。结果写入 reports/artwork-*/results.json。独立于市场版 22 项，验证模块身份、目标、策略对象、相册路径、回执及预占结算次数，未启用真实目的引擎或网关。

`api.core.hub.deliverArtwork` 只供 purpose 使用，仅支持向主人私聊发送 daily 相册作品。Meanwhile 聊天图文仍应使用 sendSegments，并保留现有权限检查和冷却。QQ 空间继续使用 diary.post。接口将缺少回执视为未知，避免自动重发的设计值得保留。若宿主未来开放通用接口，需先按 status 区分 dry-run、unknown 和 sent，不能只看 ok。

参考 [官方 PR #755](https://github.com/aureth-labs/dsh-aurabot/pull/755) 和 1.3.5 发行包 src/core/modules.js、src/chat/artwork-delivery.js。

