# ADR-001: 技术栈选型

**Status**: Accepted
**Date**: 2026-06-22
**Decider**: 用户（决策） / Claude Code（架构 lens 整理）

---

## Context

WorkBuddy 同类应用的 v1 范围已锁定（见 PRD-v1）：
- PC 桌面端，需要本地浏览器抓取能力
- SaaS 多租户，Token 计费集中管理
- 模型走 OpenAI 兼容协议，热切换
- 单人 4-5 周开发节奏

需要选定技术栈，避免后续返工。

---

## Decision

| 层 | 选型 | 版本基线 |
|----|------|---------|
| 桌面壳 | **Electron** | ≥ 32（Chromium 130+） |
| 前端框架 | **Vue 3** + TypeScript + Composition API | Vue 3.5+ |
| 前端样式 | **Tailwind CSS v4** + shadcn-vue / reka-ui | Tailwind 4.2+ |
| 前端状态 | **Pinia** | 3.x |
| 前端路由 | **vue-router** | 4.6+ |
| 后端框架 | **NestJS** + TypeScript | 11.x |
| ORM | **TypeORM** | 0.3.x |
| 数据库 | **PostgreSQL** | 16+ |
| 队列 | **BullMQ** + Redis（v2 才会大量用） | 5.x |
| 鉴权 | **@nestjs/jwt** + Passport | 11.x |
| 模型 SDK | **官方 OpenAI SDK** + 兼容 base_url | 4.x |
| 包管理 | **pnpm workspace** + Turborepo | pnpm 9 / turbo 2 |
| 桌面打包 | **electron-builder** + electron-updater | 26.x / 6.x |
| 测试 | **vitest**（单元）+ **playwright**（e2e） | 最新稳定 |

---

## Options Considered

### Option A：NestJS + Vue 3 + Electron【选用】
- **Pros**: 团队已用过（BuildingAI 同栈，记忆里有 Moyaclaw 落地经验）；TS 全栈，类型一致；NestJS 模块化对复杂域 OK；Electron 是同类产品事实标准
- **Cons**: Electron 包体大（~150MB）；Vue 3 生态比 React 略小一档

### Option B：FastAPI + React + Electron
- **Pros**: Python AI 生态强（LangChain/LlamaIndex）；React 组件库选择多
- **Cons**: 桌面壳要打包 Python runtime，体积/复杂度上去；TS↔Python 类型契约要双重维护；当前项目 Python AI 优势用不到（v1 走 OpenAI 兼容直连）

### Option C：纯 Web（B/S）
- **Pros**: 零安装、迭代快
- **Cons**: 不是"PC 端应用"了；本地浏览器抓页面（合规策略）做不了；用户已明确选 Electron

---

## Consequences

### 变得容易
- 全栈 TS，类型安全跨前后端（用 `class-validator` DTO + Vue 端共享 types 包）
- BuildingAI 现有的视觉/导航成果可作为视觉参考（不复用代码，但样式语言对齐）
- Electron BrowserView 抓三平台页面是成熟方案

### 变得困难 / 代价
- Electron 包体 ~150MB，首次下载体验差。**缓解**：用 electron-updater 增量更新；首发不带模型/资源，模型路径走云端
- pnpm workspace + Turborepo 学习成本。**缓解**：v1 monorepo 只有 3 个包（api / web / desktop / shared-types），结构简单
- Vue 3 + Tailwind v4 + reka-ui 这套在 Vue 生态相对新。**缓解**：BuildingAI 已验证可用

### 反悔成本
- **架构层面可逆**：API 与桌面壳是 HTTP/SSE 解耦的，未来加 React 移动端、Tauri 客户端不影响 NestJS
- **不可逆**：DB 选 Postgres 之后，迁到 MySQL 代价高（pgvector / JSON 操作 / 触发器风格不同）。但 v1 没必要换。

---

## Project Layout

```
D:\xiangmu\workbuddy-app/
  package.json                  # workspace root
  pnpm-workspace.yaml
  turbo.json
  docs/                         # 本目录，所有 ADR/PRD
  packages/
    shared-types/               # 跨 api/web/desktop 共享 DTO 类型
    api/                        # NestJS 后端
      src/
        modules/
          auth/                 # 登录注册、JWT
          user/                 # 用户表 + token 余额
          admin/                # 管理员后台 API
          model-config/         # 模型 CRUD + 路由
          ai-chat/              # 会话 + 流式
          agent/                # 智能体广场（系统预置）
          content/              # 爆文克隆 + 文案提取
          billing/              # token 流水 + 扣减
        main.ts
    web/                        # Vue 3 应用（Electron 渲染层）
      src/
        pages/
        components/
        stores/
        api/                    # axios 客户端
        layouts/
    desktop/                    # Electron 主进程 + preload
      src/
        main/                   # 主进程
        preload/                # 抓取脚本注入桥
        sites/                  # 三平台抓取适配器
          xiaohongshu.ts
          douyin.ts
          mp-weixin.ts
```

---

## 接受标准

W1 末验证此 ADR：
- [ ] `pnpm dev` 同时启 api / web / desktop
- [ ] Electron 窗口加载本地 web dev server，登录页跑通
- [ ] api 连 PG 完成数据库迁移，注册一个用户成功
- [ ] 一次端到端 typecheck（`turbo typecheck`）0 错误

---

## 相关
- [ADR-002-multitenant-token-billing.md](./ADR-002-multitenant-token-billing.md)
- [ADR-003-model-routing.md](./ADR-003-model-routing.md)
- [ADR-004-content-fetch.md](./ADR-004-content-fetch.md)
