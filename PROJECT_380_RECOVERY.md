# 酒窝重建恢复点

更新时间：2026-12-18

## 唯一有效工作入口

- 仓库：`liwoapi/jiuwo`
- 当前主线分支：`main`
- 当前代码：以 GitHub `main` 分支 HEAD 为准（与 `rebuild/foundation` 同步）。
- `main` 已切换为全新基础框架；旧版应用文件已从当前工作树移除。旧版提交历史仍保留在 Git 历史中，但不作为新版本代码或完成度依据。用户要求保留的需求文档已归档至 `requirements/reference/`。

## 用户确认的重建规则

1. 旧版应用代码、旧 UI 和旧实现全部不继承。
2. 所有产品需求和设计约束必须保留，来源文件放在 `requirements/reference/`。
3. 从手机基础框架开始，按阶段开发，避免一次性堆叠大量功能。
4. 视觉必须精致：浅香芋紫、淡紫、淡雾粉渐变；雾面白卡片；柔和阴影；小屏优先。
5. 不擅自删减需求；但不把旧版代码当作新版本完成度。
6. 每个阶段单独提交、构建、回归，并更新进度与恢复点。

## 当前代码结构

- `index.html`
- `src/main.js`
- `src/styles.css`
- `package.json`
- `vite.config.js`
- `.github/workflows/foundation-build.yml`
- `requirements/reference/`：原始需求与历史资料，只作规范参考。
- `PROJECT_380_REBUILD_MAP.md`：重建版需求映射，记录逐项状态与验收边界。

## 当前完成内容

手机外壳、状态栏、双页桌面、应用入口、返回桌面、设置页主题选择和本地主题保存已写入。桌面新增长按图标拖动排序、跨页排序和本地布局保存；主桌面有 3 个独立照片槽，照片存入本机 IndexedDB。设置中新增 API 中心入口：支持 OpenAI-compatible、OpenRouter、自定义兼容端点，配置 endpoint/model、输入 API Key、请求 `/models` 发现模型并测试连接；provider/endpoint/model 保存到 localStorage，API Key 仅在当前页面内存中，不做不安全的长期浏览器存储。应用功能仍按阶段逐步接入。

## 未完成与禁止误报

- GitHub Actions 已调整为监听 `main` 与 `rebuild/foundation`。run #12 对桌面交互代码 commit `6b187025a5376340ec59646b1e7bce7b108d388f` 成功；run #19 对照片组件代码 commit `500e4e62bedb974bda476f544c7ab37a3c66dee4` 成功：语法检查、6 项 Node 测试、Vite 生产构建均通过。
- 未完成真机手势、无障碍、跨设备测试。
- API 当前只实现 OpenAI-compatible 风格的模型列表连接测试；CI run #32 已通过语法检查、Node 测试与 Vite 生产构建，但尚未用用户真实中转站做端到端验收。尚未实现服务端密钥加密代理、Anthropic/Gemini 原生适配、模型运行时/真实聊天、任务路由、用量日志和多设备同步。
- 历史进度文档里的旧版通过数量不适用于重建版本。

## 下一步

下一阶段：建立服务端 API 凭据加密与代理层，再完善模型发现/能力信息和连接状态；随后把 API 运行时接入聊天前置链路。照片导入与桌面排序仍需真机验收，云备份尚未实现。


## 2026-12-18 API 安全层最新恢复点

- Supabase `jiuwo` 项目 `ttrmgmlpzirozvoefqjs` 为 ACTIVE_HEALTHY；Render 的 `jiuwo` 服务是指向 GitHub main 的静态站点，autoDeploy 开启。
- Supabase 已部署的 `model-key-vault`（JWT 校验开启）已实现按已验证用户身份保存/更新/读取/删除密钥；凭据由 Supabase Vault 管理，`user_model_api_secrets` 表 RLS 开启且无客户端策略，禁止添加 anon/authenticated 直读策略。
- 新增 `src/api-vault.js`，使用 Supabase Auth 邮箱 magic link；access/refresh token 仅在 sessionStorage，支持过期刷新；API Key 通过 HTTPS 只发送至受认证的 Edge Function，不写入浏览器持久存储。
- API 中心已接入登录、加密保存、服务端模型发现、删除密钥和退出登录 UI。用户必须先完成邮箱登录，才能操作密钥库。
- 提交：`2e7054c`、`1deab89`、`ee63e41`；Actions run #39（50279366750）已成功：依赖安装、JS 语法检查、桌面布局测试与 Vite 生产构建通过。
- 未完成验收：Supabase Auth 邮箱模板/允许回跳 URL、magic link 登录、实际供应商 API Key 保存/模型发现、聊天代理与流式输出。当前不能声称 API 已端到端连通。
- 下一步：等待并检查 GitHub Actions；核查邮箱回跳配置是否需要用户在 Supabase Dashboard 设置；随后做真实登录与密钥库无敏感值端到端测试，再接入模型运行时。

## 部署核查补充

- Render 服务配置指向 GitHub `main` 且 `autoDeploy=yes`，但最近可见 live deploy 仍是 2026-12-17 commit `8da2572`，尚未看到本轮 API Vault 代码的部署记录。
- 本轮代码已提交 main 且 Actions run #39 成功；线上页面是否已更新仍未确认。由于 Render 自动部署已开启，不手动排队重复部署；后续先观察自动部署状态。


## 2026-12-18 模型运行时新增恢复点

- 新增 `src/model-runtime.js`：`buildProviderRequest`、`parseProviderResponse`、`extractStreamDelta`、`generateText`、`streamText`。
- 普通请求通过 `model-key-vault` 的 `proxy` action 转发；流式请求通过同一受认证代理透传 SSE，不将 Provider API Key 暴露给浏览器。
- 支持请求结构适配：OpenAI-compatible/OpenRouter 使用 chat completions；Anthropic 使用 system + messages/max_tokens；Gemini 使用 systemInstruction + contents/generationConfig。
- 支持流式增量解析及 AbortSignal 取消。当前仅为可调用底层模块，尚未接入聊天界面。
- 测试：run #55（50280022660）和 run #56（50280043611）成功，生产构建通过，#56 覆盖 model-runtime 测试。
- run #49（50279851463）曾暴露 api-vault.js 生成的字面量换行转义构建错误；已修复，不能把失败 run 隐去，后续 #51/#55/#56 已成功。
- Render 服务配置 autoDeploy=yes，但最新 live deploy 仍为 2026-12-17 commit `8da2572`，没有看到本轮 main commits 的部署。不要声称已上线。

## API 运行时后续恢复点（2026-12-18）

- `src/model-runtime.js`：统一请求构造/响应解析；支持 OpenAI-compatible/OpenRouter、Anthropic、Gemini 文本普通请求和 SSE 流式请求，暴露 `generateText` 与 `streamText`。
- `src/api-vault.js`：已支持可取消的代理调用和 SSE body 读取；Magic Link callback 兼容 query token_hash 与 Supabase 默认 URL hash token 两种模式。
- Supabase Edge Function `model-key-vault` 当前 version 6；Gemini key 改用 `x-goog-api-key` header，不再拼入 URL；JWT 校验开启。
- run #55、#56、#60（50280238190）均成功；run #60 覆盖最近的 Magic Link callback 修订。
- Render autoDeploy=yes、main 分支，但最新 live deploy 仍为旧 commit `8da2572`；线上版本未确认更新。
- 尚未完成真实用户登录/供应商 key/模型请求验收；聊天 UI 尚未接入运行时。

## API 中心测试入口恢复点（2026-12-18）

- API 中心新增模型连通性测试区域，输入短文本后调用 `generateText` 走安全代理，验证服务端 Vault 凭据与模型普通生成链路；结果只显示模型回复或错误摘要。
- CI 新增对 `src/api-vault.js` 与 `src/model-runtime.js` 的独立语法检查。
- 最新 Actions run #68（50280794925）已触发，当前排队；等待结果后再确认本阶段构建。
- Render 仍未出现本轮 main 代码的 live deploy 记录；autoDeploy 已开启但部署事件链路仍需进一步排查。


## Render 自动部署排查补充（2026-12-18）

- 已确认 Render 服务仓库/分支配置为 `liwoapi/jiuwo` / `main`，autoDeploy=yes。
- 最近 7 天 Render 服务事件中没有本轮 main commit 对应的 build_started/deploy_started 事件；当前 live deploy 仍为旧 commit `8da2572`。
- 未调用手动部署，因为服务 autoDeploy 开启；下一步查 Render Dashboard 的 GitHub integration/webhook connection。

## 新增技术核查（2026-12-18）

- SSE 解析已拆为独立纯函数并补充 CRLF、多 data 行、[DONE]、非法 JSON 测试；Actions run #76（50297943079）待完成确认。
- Render 服务配置核实为静态站点，当前 Build Command 是 `echo 'Publishing JIUWO static site'`，Publish Directory 是 `.`，并非 Vite 的 `npm install && npm run build` / `dist`。当前 Render 工具没有更新现有静态站点构建配置的能力，不能在此处安全代改。
- 下一步需在 Render Dashboard 同时修正构建命令/发布目录并检查 GitHub 仓库连接与 webhook；自动部署恢复后再做线上验收。


## SSE 回归测试失败修复点（2026-12-18）

- run #76/#80 暴露 SSE 帧解析新增测试失败：正则误用了双重转义，无法识别 CRLF。已改为真实换行分割正则，并将测试样本改为 String.fromCharCode 构造 CRLF。
- 修复提交 `262ce93f6a439318d5ed8450ca22919c8cc4fe6e` 的 run #81（50298117925）排队中；恢复时先检查该 run 最终结果。
