# WorkBuddy 同类自媒体 PC 应用

> 自媒体创作者的桌面端 AI 工作台。v1 聚焦"AI 会话 + 智能体 + 爆文克隆/文案提取"四件事。

## 文档导航

请按这个顺序读，写代码前必须看完：

1. [PRD-v1.md](./docs/PRD-v1.md) — v1 产品需求 / 范围 / 风险
2. [Roadmap.md](./docs/Roadmap.md) — Now / Next / Later 路线图
3. [ADR-001-tech-stack.md](./docs/ADR-001-tech-stack.md) — 技术栈选型
4. [ADR-002-multitenant-token-billing.md](./docs/ADR-002-multitenant-token-billing.md) — 多租户隔离 + Token 计费域
5. [ADR-003-model-routing.md](./docs/ADR-003-model-routing.md) — 模型路由抽象
6. [ADR-004-content-fetch.md](./docs/ADR-004-content-fetch.md) — 内容抓取合规策略

## v1 范围（4-5 周）

| 模块 | 含义 |
|------|------|
| 登录注册 + Token 计费 | 邮箱密码注册、JWT、Admin 配单价、积分制扣减 |
| AI 会话 + 智能体广场 | 系统预置 6-8 个智能体，流式对话，模型可切 |
| 管理员后台 + 模型配置 | OpenAI 兼容 API key 管理，热切换 ≤ 60s |
| 爆文克隆 + 文案提取 | 客户端本地抓三平台链接，AI 改写 |

## v2 / Later 不在 v1

- 平台账号自动发布 / 定时任务 / 知识库 / 数字员工 / 充值付费
- 详见 [Roadmap.md § Next](./docs/Roadmap.md)

## 技术栈

NestJS 11 + Vue 3 + Tailwind v4 + PostgreSQL 16 + Electron 32+，pnpm workspace + Turborepo 一统。

## 当前状态

🚧 **W1 脚手架已创建，正在补齐验收。**

当前仓库已经包含 pnpm workspace + Turborepo、NestJS API、Vue 3 Web、Electron Desktop、shared-types、PostgreSQL/TypeORM 初始迁移、登录/注册页面和基础 JWT 流程。W1 的目标不是完成全部 v1 功能，而是把基础工程跑通并形成可验证证据。

## W1 验收边界

以 [ADR-001](./docs/ADR-001-tech-stack.md) 为准：

- `pnpm dev` 能同时启动 API / Web / Desktop。
- Electron 窗口能加载本地 Web dev server，登录/注册页可用。
- API 能连接 PostgreSQL，迁移能运行，一个用户能注册成功。
- `pnpm typecheck` 通过且 0 错误。

## 本地开发命令

```bash
pnpm install
pnpm db:up
pnpm db:migrate
pnpm dev
pnpm typecheck
```

如果本机不用 Docker，也可以使用便携 PostgreSQL 脚本：

```bash
pnpm pg:init
pnpm pg:start
pnpm pg:status
```
