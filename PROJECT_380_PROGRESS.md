# 酒窝重建进度

> 当前项目已按用户确认从头重建。旧版应用代码不再作为新版本基础；原始需求资料保存在 `requirements/reference/`，不丢弃、不自动继承旧实现。

## 当前阶段

- 阶段：第一阶段 · 手机基础框架与连接入口（桌面、照片组件、API 基础配置）
- 主线分支：`main`（本轮直接在 main 持续重建）
- 基础版本：0.1.0
- 当前代码：以 GitHub `main` 分支 HEAD 为准（与重建分支同步）。
- 已建立：Vite 工程、手机外壳、状态栏、双页桌面、应用入口/返回、主题切换、本地主题偏好、应用占位页。
- 本轮新增：桌面应用顺序规范化、长按拖动排序、跨页排序、本地布局持久化；桌面 3 个照片槽支持图片选择、8 MB 单图限制、IndexedDB 本机保存和刷新后恢复；新增 API 中心入口，支持 OpenAI-compatible / OpenRouter / 自定义兼容端点配置、模型列表请求与连接测试；配置项本机保存，API Key 仅保留在当前页面内存，不写入 localStorage。
- 验证状态：桌面与照片组件的历史基础构建 run #19 成功。API 中心 endpoint 规范化与密钥字段剔除测试已通过；GitHub Actions run #32（commit `73e9504485e3df14edd7416444b8686f3b7535b1`）成功，语法检查、Node 测试与 Vite 生产构建均通过。未进行真实第三方中转站连接验收、服务端密钥加密验收和真机验收。
- 当前策略：按完整板块推进，完成后运行构建与回归，再进入下一模块；不把未验收的功能计入完成。照片当前仅保存在本机浏览器 IndexedDB，不代表云备份。API endpoint/provider/model 配置保存在本机；API Key 不持久化，刷新后需重新输入。

## 视觉基准

浅香芋紫 `#d6c8ff`、淡紫 `#e8d9ff`、淡雾粉 `#fef0ff`；雾面白卡片、柔和渐变、低对比淡紫阴影。桌面应用图标按参考视频缩小至约 47px，统一低饱和紫系，不沿用参考视频的配色。避免墨绿、深色主视觉、刺眼纯紫和过度模糊背景。手机界面优先适配小屏幕，桌面端提供设备预览。

## 需求执行口径

- `requirements/reference/PROJECT_380_REGISTRY.md` 是历史 380 项需求登记原件。
- `requirements/reference/PROJECT_380_PROGRESS.md` 与 `PROJECT_380_RECOVERY.md` 仅作历史实施记录参考，不代表新版本已有实现。
- `requirements/reference/docs/` 保存原始产品规格、深度审计、应用审计和社交导入要求。
- 新版本从零验收：旧版任何功能均不自动计入新版本已完成数量。
- 每个阶段更新本文件、恢复点和需求映射 `PROJECT_380_REBUILD_MAP.md`；不把实施批次、代码存在、自动化通过和线上验收混为一谈。


## 2026-12-18 · API 安全连接阶段

- 核查确认：Supabase 项目 `jiuwo`（`ttrmgmlpzirozvoefqjs`）状态为 `ACTIVE_HEALTHY`；已存在 `model-key-vault` Edge Function（JWT 校验开启），并已部署 Vault 密钥保存/更新/读取/删除、按用户身份隔离、模型发现与代理请求入口。
- 数据库已存在 `public.user_model_api_secrets`，启用 RLS 且没有客户端策略；凭据实际存入 Supabase Vault，表只保存元数据和 Vault secret_id。安全顾问仅提示该表启用 RLS 但无策略（INFO），这是刻意禁止客户端直接读写的设计，不应为消除提示而开放策略。
- 前端新增 `src/api-vault.js`：通过 Supabase Auth 邮箱 magic link 登录；会话仅保存在当前标签页 sessionStorage，支持 refresh token 更新；请求密钥库时使用 Bearer 用户会话，密钥本身不进入 localStorage。
- API 中心改为服务端安全保存/更新/删除默认 Provider 配置，支持服务端模型发现；UI 增加账号登录状态、发送登录链接、退出登录、删除密钥和安全说明。公开 publishable key 仅用于前端 Supabase 请求，不是服务端 secret。
- 代码提交：`2e7054c`（新增 vault 客户端）、`1deab89`（API 中心接入认证密钥库）、`ee63e41`（样式）。
- GitHub Actions run #39（run ID `50279366750`）已完成并成功：依赖安装、JavaScript 语法检查、桌面布局测试、生产构建均通过。该 run 覆盖本轮 API Vault 客户端、API 中心接入和样式代码。
- 尚未完成：实际邮箱 magic link 登录回跳验收、真实 Provider API Key 保存与模型列表端到端验收、聊天/流式生成代理、Anthropic/Gemini 原生请求体适配。不得把现有代码和部署函数误报为端到端验收通过。


- Render 部署核查：服务配置为 main 分支、autoDeploy=yes，但最新可见 live deploy 仍指向 2026-12-17 的旧 commit（`8da2572`），尚未看到本轮 API Vault 代码部署记录。因此本轮代码已进入 GitHub main 且 CI 通过，但不能说线上页面已更新；遵循自动部署配置，暂不手动触发重复部署。


## 2026-12-18 · 统一模型运行时与流式请求基础

- 新增 `src/model-runtime.js`：统一文本消息结构，按 Provider 构造 OpenAI-compatible/OpenRouter、Anthropic、Gemini 的请求体；统一解析三类响应。
- 增加服务端代理普通请求入口调用：`action=proxy`，API Key 从 Vault 在 Edge Function 内部读取，浏览器不接触密钥。
- 增加流式响应读取：Edge Function 透传上游 SSE，前端按 OpenAI-compatible、Anthropic、Gemini 事件提取文本增量，支持 AbortSignal 取消并回收 reader。
- 新增 `tests/model-runtime.test.js` 覆盖 Provider 请求体、响应解析、流式增量和无效输入。
- GitHub Actions run #55（50280022660）和 run #56（50280043611）成功；#56 覆盖新增运行时、流式解析和测试文件。此前 run #49 曾因 api-vault.js 的换行转义错误导致生产构建失败，已修复，后续 run #51/#55/#56 构建成功。
- 目前运行时为可调用模块，尚未接入聊天 UI；尚未完成真实用户登录、真实 API Key、真实供应商普通/流式请求验收。Gemini/Anthropic 供应商细节仍需实测。
- Render 仍未出现本轮 main commit 的部署记录；服务配置 autoDeploy=yes，但 live deploy 仍为旧 commit `8da2572`。不手动触发重复部署，继续核查 Render GitHub webhook/自动部署事件。

## API 运行时与安全修订（2026-12-18）

- 新增 `src/model-runtime.js`，统一 OpenAI-compatible/OpenRouter、Anthropic、Gemini 文本请求结构、响应解析、SSE 增量提取、普通请求与流式请求函数。
- `src/api-vault.js` 增加可取消请求的安全代理调用、SSE 响应读取；Magic Link 回跳同时兼容 Supabase token_hash query 和默认 access_token/refresh_token URL hash 两种形式。
- Supabase `model-key-vault` Edge Function 已升级至 version 6：Gemini API Key 不再放在请求 URL query 中，改为 `x-goog-api-key` 请求头，降低密钥出现在 URL 日志中的风险；JWT 校验保持开启。
- 新增模型运行时测试，覆盖 OpenAI-compatible、Anthropic、Gemini 请求体与响应解析，以及流式文本增量提取。GitHub Actions run #55（50280022660）与 #56（50280043611）成功；最新 Magic Link callback 修订的 GitHub Actions run #60（50280238190）已成功，语法检查、Node 测试与生产构建均通过。
- Render 当前仍显示旧 live deploy commit `8da2572`（2026-12-17），虽然服务配置 autoDeploy=yes / branch=main；暂未看到最新 main 提交部署。不要声称已上线，也不手动触发重复部署。
- 未完成：真实邮箱登录、真实 API Key 保存与供应商模型请求、聊天 UI 接入、生产环境流式请求验收。

## API 中心真实生成测试入口（2026-12-18）

- API 中心新增“模型连通性测试”卡片：可输入一条测试消息，调用统一 `generateText`，通过受认证的服务端代理执行普通文本生成并显示结果/错误。
- API 运行时与 Vault 客户端均纳入 CI JavaScript 语法检查；生产构建会继续覆盖动态模块依赖。
- 最新 CI run #68（50280794925）已触发，当前排队中，待完成后核验。
- 真实生成仍需用户在网站内完成邮箱登录并保存自己的 Provider API Key；聊天 App 尚未接入，API 中心测试入口不等于聊天系统已完成。


## Render 自动部署事件核查（2026-12-18）

- Render 服务配置确认：静态站点 `jiuwo`，仓库 `liwoapi/jiuwo`，分支 `main`，`autoDeploy=yes`。
- Render 最近 7 天事件记录未出现本轮 main commits 对应的 build/deploy 事件；部署列表最新 live 仍是旧 commit `8da2572`。当前证据指向 GitHub→Render 自动部署触发链路未产生事件，而非新构建失败。
- 不手动触发部署，以免违反 autoDeploy 已开启时的重复部署规则。后续需要在 Render Dashboard 检查 GitHub 仓库连接/部署事件；未确认前端上线前，不进行真实网页端验收。


## 流式解析回归与 Render 配置复核（2026-12-18）

- SSE 帧解析抽为可单测函数，补充 CRLF、多 data 行、[DONE] 与非法 JSON 用例；对应 Actions run #76（50297943079）执行中，待最终状态确认。
- Render 静态站点配置再次核对：repo/main/autoDeploy=yes，但 buildCommand 当前为 `echo 'Publishing JIUWO static site'`、publishPath 为 `.`。这与 Vite 标准构建产物 `dist` 不一致；现有 Render 工具未提供更新静态站点构建配置的接口，因此未擅自创建新站点或改动生产服务。
- 需要在 Render Dashboard 将 Build Command 改为 `npm install && npm run build`、Publish Directory 改为 `dist`，并检查 GitHub repository integration/webhook。此配置问题与无自动部署事件共同构成线上版本滞后的阻塞项。


## SSE 测试修正记录（2026-12-18）

- 新增 SSE 多行 data/CRLF 测试后，首次 CI 暴露解析函数换行正则转义错误；已修复为真实 CRLF/LF 分割，并修正测试 fixture 使用真实 CRLF 字符。
- 修复提交 `262ce93f6a439318d5ed8450ca22919c8cc4fe6e` 对应 Actions run #81（50298117925），当前排队中，必须等成功后才标记本轮回归通过。
