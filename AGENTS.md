# Meanwhile 机制文档维护

运行逻辑以 modules/meanwhile 下的源码为准。docs/mechanisms.json 是用户可见机制的索引，插件运行时不读取它。项目根目录执行命令，Node.js 22.2+，无需安装依赖。

1. 改变用户可见行为时，先核实入口、成功条件、场景限制和数据去向。只修改涉及的 nodes 与 links。纯内部重构仅在源码路径改变时更新索引。
2. nodes 使用稳定英文 id、现有 group、简短中文 name、相对模块根目录的 source 和一句 summary。links 每行依次为来源 id、去向 id、箭头文字、视图 id 数组。同一方向只登记一次，可同时出现在多张图。双向影响用两条各自明确的单向边。
3. 总览图只放在模块内的 Mechanisms.md，仅展示主线。专题图按场景选边，保持短标签。patch 出发的虚线只表示可选宿主补丁。新增乐子时同步 activities 名称，心情和精力数值直接来自 joyEffects。不要把概率和间隔照抄到多处。
4. 执行 `node scripts/docs.mjs`，再运行 `node scripts/docs.mjs --check`。检查变更，连同机制 JSON 和模块内的 Mechanisms.md 一起提交。构建时也会自动生成 Mechanisms.md。请通过机制 JSON 更新图表，README 由人工维护。
5. 安装、权限、隐私或默认外发行为变化时，另行更新对应的人工说明。已被替代的说明直接删除并清理引用。市场投稿只包含模块内的成品文档。

校验能发现断链、重复关系和生成内容过期，不能判断源码是否新增了清单尚未描述的行为。改动连线后在支持 Mermaid 的 Markdown 预览中检查图的可读性。

## 构建与投稿

仅维护一套核心实现，位于 `modules/meanwhile/`。修改面板时编辑 `panel-src/*.inc`，运行 `node scripts/panel.mjs` 重建市场版面板。增强功能只维护 `extras/trial/` 内的后端和面板片段，以及 `extras/install.mjs` 的接入位置。

使用 Python 3.10+ 和 Node.js 22.2+，在仓库根目录运行以下命令。无需安装第三方依赖。

```powershell
python scripts/build.py
# 可选，传入本机宿主目录以运行两种安装状态的离线测试
python scripts/build.py "$HOME\.dsh\profiles\desktop\node_modules\dsh-aurabot-qq"
```

构建会生成市场面板、计算增强包匹配清单，并在临时目录检查版本保护、安装与还原，随后输出两个 ZIP 到 `dist/`。请从生成的增强 ZIP 安装，源码中的 extras 目录没有构建生成的 base.json。

向社区市场投稿时只复制 `modules/meanwhile/` 到官方仓库，按官方流程重新生成目录并校验打包。请勿提交 extras、宿主补丁或本地测试数据。版本变动时同步更新入口、模块清单和文档，重新构建匹配的增强包。
## 每次更新与发布

1. 同步修改模块入口、module.json、两份 README 和 TestBench 中引用的包版本（runner、patches、live 及使用说明）。更新 CHANGELOG，其他文档只保留最新适用结果。
2. 按上文生成面板与机制文档。打包前可用 scripts/build.py --check-only 加隔离宿主目录做模块测试。在 AuraBot-TestBench 下用 Node 24 分别运行 node runner.mjs --source 和 node runner.mjs --next --source。按改动补测补丁或真实模型，付费测试先征得授权。
3. 更新工作区的 Meanwhile-市场投稿说明.md，包含版本链接、权限、默认行为及测试范围。区分源码、发布包、模拟和真实模型结果。按用户要求确认文案后再发布。
4. 个人仓库以同一提交发布 main、vX.Y.Z 标签和 GitHub Release，附同版本市场包、增强包。使用 GitHub 私密邮箱，排除本机配置、凭据、测试报告与临时文件。
5. 市场仓库仅同步模块和生成的目录，按官方流程运行 catalog、check 与 pack。已有待审 PR 时更新原分支、标题、正文及简短评论。不要重复投稿或将个人增强包带入市场。
