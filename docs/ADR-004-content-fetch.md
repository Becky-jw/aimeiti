# ADR-004: 内容抓取（爆文克隆 / 文案提取）合规策略

**Status**: Accepted
**Date**: 2026-06-22

---

## Context

v1 必须支持：用户粘贴一条小红书 / 抖音 / 公众号链接，系统拿到正文/标题/标签 → 用于克隆和提取。

潜在做法：
- A. 服务端集中爬：NestJS 后端用 Playwright/HTTP 抓三平台页面
- B. 客户端本地抓：Electron BrowserView 加载页面，注入脚本提取
- C. 第三方 API：买现成的爬虫服务

合规与风险：
- 三家平台都有反爬机制，集中爬会被风控、IP 拉黑
- 集中爬涉及"代为访问"，平台明文禁止，可能触发 reverse engineering 条款
- 第三方爬虫服务质量参差，且把数据流转给第三方有隐私问题

---

## Decision

### 1. 抓取在客户端本地完成（方案 B）

```
[Electron 主进程]
     │ 打开 hidden BrowserView 加载用户提供的 URL
     │ （走用户自己的 IP、浏览器指纹、可能的登录态）
     │
     ▼
[BrowserView] DOM ready
     │
     ▼
[预加载脚本注入]
     │ 按 URL host 选适配器：xiaohongshu / douyin / mp-weixin
     │ 适配器从 DOM 提取 { title, content, tags, author, cover_image_urls, raw_html_excerpt }
     │
     ▼
[IPC 上传到 Electron 主进程]
     │ 主进程清理 BrowserView
     │
     ▼
[渲染进程 Vue 把结果 POST /api/v1/content/extract 给后端]
     │
     ▼
[后端] 仅做：URL 哈希去重、按 user_id 持久化、不重复抓
     │
     ▼
[文案提取页] 显示结果 / [爆文克隆页] 喂给 LLM
```

### 2. 站点适配器分层

```ts
// packages/desktop/src/sites/index.ts
export interface SiteAdapter {
  match(url: URL): boolean
  extract(window: BrowserWindow): Promise<ExtractedPost>
}

// 三个文件，每个负责一家
export const adapters: SiteAdapter[] = [
  xiaohongshuAdapter,
  douyinAdapter,
  mpWeixinAdapter,
]
```

每个适配器要可独立替换（平台改前端就改这个文件），不动后端。

### 3. v1 抓取边界

| 平台 | v1 支持 | 说明 |
|------|---------|------|
| 小红书图文笔记 | ✅ | 抓正文、标题、话题标签、图片 URL |
| 小红书视频笔记 | ⚠️ | 抓文案部分，视频转写 v2 |
| 抖音视频 | ⚠️ | 抓标题、话题、可见的描述；视频转写 v2 |
| 公众号文章 | ✅ | 抓正文、标题、作者；图床抓 URL |
| 视频转写（音频→文字）| ❌ | v2 接 ASR API |

### 4. 反爬应对

- **不模拟浏览器自动化**：BrowserView 是用户的真浏览器，反爬难度等同于「人浏览」
- **限速**：客户端单用户 30 秒只能抓 1 条（前端 loading 状态控制）
- **失败兜底**：提取脚本失败 → 弹「这条链接暂不支持，可手动粘贴文案」输入框，让用户复制粘贴正文继续走克隆
- **平台改前端**：监控提取成功率，<80% 在 admin 后台报警，触发更新适配器

### 5. 服务端的边界（不做的事）

- ❌ 后端不主动访问三平台 URL
- ❌ 后端不存任何爬虫脚本 / cookie
- ❌ 不做"批量抓取"接口（v2 评估）

后端只做：
- ✅ 接收客户端 POST 上来的 ExtractedPost JSON
- ✅ 按 `(user_id, url_hash)` 去重
- ✅ 持久化、关联草稿
- ✅ 调 LLM 做克隆改写

### 6. 法律 / TOS 友好性

| 行为 | 在 v1 是否做 | 风险等级 |
|------|------------|---------|
| 让用户主动粘贴自己看到的链接 → 客户端抓 | ✅ | 低（用户主动行为，类似浏览器收藏） |
| 服务端用机器人定时爬 | ❌ | 中-高 |
| 复刻原作者文案直接发 | ❌ | 高（侵权）— UI 提示「克隆 ≠ 搬运」 |
| AI 改写后作为参考素材 | ✅ | 低（合理使用） |

UI 文案要明确：「克隆是用 AI 学习爆款结构和选题，生成原创内容，请勿搬运」。

---

## Options Considered

### A. 服务端集中爬【拒绝】
- 合规风险高、IP 易封、运维成本（代理池）大
- 破坏用户隐私（用户的浏览/登录态共享给服务端）

### B. 客户端本地抓【选用】
- 合规上同等于「用户用浏览器看页面」
- 反爬难度低，本地浏览器指纹真实
- 缺点：客户端必须在线（v2 定时任务设计要考虑）

### C. 第三方爬虫 API【拒绝】
- 数据要过第三方，隐私风险
- 成本不可控
- 第三方挂掉影响产品稳定性

---

## Consequences

### 变得容易
- 法律合规清晰：用户主动粘贴 → 用户的浏览器抓 → 用户授权 AI 处理
- 反爬天然友好（真浏览器）
- 后端无爬虫依赖，运维简单

### 变得困难
- v2 定时任务必须设计成「客户端在线时才执行」或「云端浏览器代为执行（高风险）」
- 视频转写 v2 时仍要面对「视频文件下载」问题（拟用 yt-dlp 或前端取流）
- 适配器维护成本随平台改前端线性增长

### 反悔成本
- 改成服务端爬的代价：要加代理池 + 反爬框架 + 合规审查，工作量 ≥ 2 周
- 但 v2 真要做"批量自动化"时，可能要走「云端无头浏览器 + 用户授权登录态」混合方案，本 ADR 不预设

---

## 接受标准

- [ ] 三个站点适配器分别能从真实页面提取出 `{title, content, tags?, cover?}`
- [ ] 客户端 IPC 通道有完整类型 + 错误码
- [ ] 服务端 `/api/v1/content/extract` 接收/去重/持久化跑通
- [ ] 提取失败时有 fallback「手动粘贴」入口
- [ ] UI 上「克隆 ≠ 搬运」文案审核确认

---

## 相关
- [ADR-001-tech-stack.md](./ADR-001-tech-stack.md)
- [ADR-003-model-routing.md](./ADR-003-model-routing.md)
