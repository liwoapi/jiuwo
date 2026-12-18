# 酒窝 380 项重建映射（阶段记录）

> 本文件只记录重建版当前代码对应的进度。原始 380 项登记保存在 `requirements/reference/PROJECT_380_REGISTRY.md`，不得因旧版曾标记完成而自动计入重建版。

## 本阶段：手机基础与 API 连接入口

| 需求 | 当前重建版状态 | 说明 |
|---|---|---|
| R001 | 部分实现 | 手机壳、状态栏、日期时间；锁屏/PIN/通知预览待做。 |
| R002 | 部分实现 | 双页桌面、长按拖动排序、顺序本地保存；文件夹、图标尺寸设置、应用抽屉待做。 |
| R003 | 部分实现 | 主桌面有 3 个照片槽；时钟/日历/天气/纪念日/角色状态等组件待做。 |
| R004 | 未实现 | 小组件尺寸、位置、轮播、裁剪、缩放、旋转与布局锁定待做。 |
| R010 | 已有基础实现，待真机验收 | 照片槽只放在主桌面；独立应用页不注入照片组件。 |
| R011 | 已有基础实现，待真机验收 | 当前应用页路由不会显示桌面照片槽。 |
| R012 | 部分实现 | 三个照片槽放在桌面欢迎组件中；与应用图标混合排布、尺寸和位置自定义待做。 |
| R013 | 部分实现 | 图片存入本机 IndexedDB，刷新后恢复；跨设备与云端同步待做。 |
| R014 | 已有基础实现，待真机验收 | 不在独立应用页重复添加照片区块。 |
| R155 | 部分实现 | API 中心支持 OpenAI-compatible、OpenRouter、Anthropic、Gemini、自定义兼容端点配置；Provider/Endpoint/Model 完整分层待做；已新增 OpenAI-compatible/OpenRouter、Anthropic、Gemini 文本请求体适配和统一响应解析模块，真实供应商验收待做。 |
| R156 | 部分实现，待端到端验收 | 新增 Supabase Auth 邮箱登录与 model-key-vault 调用；API Key 通过受认证 Edge Function 写入 Supabase Vault，浏览器不持久化密钥；Magic Link 回跳兼容 query 与 hash 两种返回格式。真实登录和保存/读取验收待做。 |
| R158 | 部分实现 | 已有服务端模型发现并返回模型元数据（能力、上下文、价格字段按供应商数据提供）；前端展示与完整元数据标准化、真实供应商验收待做。 |
| R166 | 部分实现，待安全验收 | Supabase Vault 密钥存储函数已部署，按 user_id/profile_id 隔离，Edge Function JWT 校验开启；密钥轮换、权限审计、真实用户隔离测试待做。 |

## 当前 API 基础边界

- 当前只测试 OpenAI-compatible 风格的 `GET /models` 接口。
- API 地址、Provider 和默认模型保存在本机浏览器。
- API Key 不写入 localStorage、仓库或前端构建产物；页面刷新后需重新输入。
- 浏览器直连是否成功取决于中转站是否开放 CORS。正式使用应迁移到服务端加密代理。
- 当前“连接成功”只表示模型列表接口返回成功，不代表聊天 UI 尚未接入统一运行时；底层普通请求与 SSE 流式请求模块已建立，真实供应商验收、工具调用仍待做。

## 验收边界

- 代码实现、单元测试、CI 构建、浏览器手测、真实供应商验收分别记录。
- 没有实际连接用户的中转站之前，不得声称 API 已真实连通。
- 没有服务端密钥存储与代理之前，不得声称 API Key 已安全持久化。


## API 安全层实施补充（2026-12-18）

- `src/api-vault.js` 负责邮箱 magic link、会话刷新、Vault list/save/delete/models 请求；会话限当前标签页 sessionStorage。
- API 中心已移除浏览器直连供应商模型列表的旧流程，改为服务端模型发现；API Key 只在保存操作中短暂进入页面内存和 HTTPS 请求体，保存后清空输入框。
- `user_model_api_secrets` RLS 开启但无客户端策略是预期安全状态；不要为清除 INFO 级顾问提示而添加公共策略。
- 未经真实邮箱登录及真实供应商密钥验收，不得标记为完成。


## 统一模型运行时（2026-12-18）

- `src/model-runtime.js` 提供三类 Provider 的文本请求构造、响应解析、流式增量提取、普通请求与 SSE 流式调用。
- 流式代理支持 AbortSignal；浏览器端只接收文本响应，不接触 API Key。
- 自动化测试覆盖 Provider 请求结构、响应提取、流式增量解析和无效输入；GitHub Actions run #56 成功。
- 运行时尚未接入聊天 UI，也尚未通过真实供应商密钥端到端验收。


## 安全修订（2026-12-18）

- Supabase Edge Function `model-key-vault` version 6：Gemini API Key 使用 `x-goog-api-key` header，不再出现在上游 URL query。
- Magic Link 登录回跳支持 Supabase token_hash query 与 access/refresh token hash 两种模式。
- 统一模型运行时测试由 Actions run #56 通过；最新登录回跳兼容改动 run #60 等待 CI。


## API 中心模型连通性测试入口（2026-12-18）

- API 中心新增一条短文本模型测试功能，使用 `generateText` 通过服务端 Vault 代理执行普通生成；用于用户保存真实 Provider 凭据后的端到端验收。
- CI 独立检查 `src/main.js`、`src/api-vault.js`、`src/model-runtime.js` 语法，并执行全部 Node 测试与 Vite 生产构建。
- 当前状态：代码已提交，run #68 等待执行；真实用户邮箱与供应商密钥仍需在部署后的页面中完成验收。


## Render 部署验收状态（2026-12-18）

- Render 配置为仓库 `liwoapi/jiuwo`、main 分支、autoDeploy=yes。
- 最近 7 天服务事件未见本轮 main commits 的构建或部署事件，线上 live commit 仍是 `8da2572`。
- 目前不能标记为部署完成；应先恢复 GitHub→Render 自动部署事件，再做线上页面与真实 API 验收。


## 部署构建配置阻塞（2026-12-18）

- Render 静态站点仍绑定 `liwoapi/jiuwo` 的 `main`，autoDeploy=yes，但 Build Command=`echo 'Publishing JIUWO static site'`、Publish Directory=`.`，与 Vite `dist` 构建产物不一致。
- 当前 Render 可用工具无法更新已有静态站点的 build/publish 配置；不新建重复生产站点，不冒险更改服务。
- 线上部署验收阻塞条件：Dashboard 配置 `npm install && npm run build` 与 `dist`，检查 GitHub integration/webhook，然后等待新 commit 自动部署。


## SSE 解析回归修复待验收（2026-12-18）

- SSE 帧解析增加 CRLF/LF 与多行 data 测试时，CI 发现换行正则双重转义问题；已修复。
- 修复 commit `262ce93f6a439318d5ed8450ca22919c8cc4fe6e` 的 run #81（50298117925）仍排队，待通过后再更新状态。
