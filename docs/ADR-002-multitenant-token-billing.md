# ADR-002: 多租户隔离 & Token 计费域

**Status**: Accepted
**Date**: 2026-06-22

---

## Context

v1 是 SaaS 多租户。用户（租户）共享一个数据库，但数据必须强隔离；Token 是产品的"货币"，所有 AI 调用都要扣减并能审计；管理员能为不同模型配置单价并按"积分"折算。

误操作会导致：
- 跨租户读到别人的会话/草稿（最严重）
- 计费错算导致用户投诉或公司亏损
- API key 泄露给前端

---

## Decision

### 1. 域划分（Bounded Contexts）

```
┌──────────────┐  ┌──────────────┐  ┌──────────────┐
│  Identity    │  │   Billing    │  │  AI Routing  │
│ (auth/user)  │──│ (token 流水) │◀─│ (model conf) │
└──────────────┘  └──────────────┘  └──────────────┘
        ▲                  ▲                ▲
        └────────┬─────────┘                │
                 │                          │
        ┌────────▼─────────┐       ┌────────▼────────┐
        │  Conversation    │       │    Content      │
        │  (chat/agent)    │──────▶│ (clone/extract) │
        └──────────────────┘       └─────────────────┘
```

每个域：
- 有自己的 NestJS 模块 + 自己的 service / repository
- 跨域只通过 service 接口或事件，不直接读对方表
- 例：Conversation 不去 join `user.token_balance`，而是发 `TokenConsumeRequested` 事件交给 Billing

### 2. 数据隔离规则

**铁律**：所有用户态数据表都带 `user_id uuid NOT NULL`，且：
- 在 BaseRepository 层封装 `findByOwner(userId, ...)` 抹平
- TypeORM Entity 里用 `@Index(['userId'])`
- 任何 controller 都从 JWT 拿 `req.user.id`，**禁止**前端传 `userId` 参数
- Admin 接口走独立的 `AdminGuard`，可跨租户读

当前实现选择 UUID 作为公开/内部主键，避免递增 ID 暴露租户规模；`model_config` 属于 Admin/global 配置表，不按普通用户态表强制带 `user_id`。

**违反此规则属于架构 smell**，code review 一律打回。

### 3. Token 计费模型

#### 3.1 单价配置（管理员后台）

```ts
// model_config 表
{
  id: 'mc_xxx',
  name: 'gpt-4o',
  type: 'chat' | 'image',
  provider: 'openai-compatible',
  base_url: 'https://api.deepseek.com/v1',  // 或 OneAPI 中转
  api_key: <encrypted>,
  // 单价（"产品积分"，统一货币）
  input_price_per_1k_tokens: 10,    // 1k input token = 10 积分
  output_price_per_1k_tokens: 30,
  enabled: true
}
```

为什么用「积分」而不是直接用 RMB/USD：
- 中转站价格波动，Admin 想调价时不影响用户体验
- 同一积分余额可消费不同模型，用户不需要懂技术
- 后期接入支付时，"100 RMB = 10000 积分"映射 Admin 单独配

#### 3.2 计费流程（事务一致性）

```
[User] 发起一次 chat 请求
     │
     ▼
[AIRoutingService] 选好模型，知道单价
     │
     ▼
[BillingService.preCheck(user_id, estimated_cost)]
     │  余额不足 → 抛 PaymentRequired
     ▼
[ChatProvider.stream] 调 OpenAI 兼容 API
     │
     ▼ (流式完成后拿到 usage)
[BillingService.charge(user_id, conversation_id, model_id, prompt_tokens, completion_tokens)]
     │  事务：扣 user.token_balance + 写 token_ledger
     │  失败 → 重试 3 次，最终落 dead-letter（不影响用户已收到的消息）
     ▼
[流水落库]
```

**为什么不预扣**：
- 预扣后失败要退款，事务复杂度高
- v1 用「事后扣」+「pre-check 估算余额」的简化模式，少量超扣（≤ 1 条会话）可接受
- v2 接收款时再升级到「预授权 + 实扣」

#### 3.3 流水表（不可篡改）

```ts
// token_ledger 表（append-only）
{
  id: uuid pk,
  user_id: uuid,
  type: 'consume' | 'recharge' | 'refund' | 'admin_adjust',
  delta: int,              // 正数 = 加，负数 = 扣
  balance_after: int,      // 写入时余额（用于审计）
  context: jsonb,          // { conversation_id, model_id, prompt_tokens, completion_tokens, raw_usage }
  created_at: timestamptz
}
```

`balance_after` 跟 `user.token_balance` 一致性靠**乐观锁** + **行级 SELECT FOR UPDATE**保护。

### 4. 角色与鉴权

```
public                 → 注册/登录页
authenticated user     → 所有 /api/v1/* 业务接口
admin                  → /api/v1/admin/*（独立 Guard）
super_admin            → 改 admin 角色 / 改单价（v2 才区分）
```

JWT payload：`{ sub: user_id, role: 'user' | 'admin', iat, exp }`

### 5. API Key 加密

- DB 存的 `api_key` 用 AES-256-GCM 加密，密钥从 env 读
- 编辑接口返回 `sk-***1234`（脱敏）
- 任何接口都**不返回**明文，只在调模型时服务端解密

---

## Consequences

### 变得容易
- 三个域职责清晰，加新功能（v2 知识库/数字员工）时可以平行做
- 流水可审计、对账可做
- API key 加密保证即使 DB 泄露也不直接暴露

### 变得困难
- 跨域不能直接 join，统计/报表场景要走 BFF 或 view
- 「事后扣」可能有少量超扣，需要监控日均超扣金额
- 加密 key 的运维（轮转 / 备份）要单独考虑

### 反悔成本
- 域划分错了改起来痛，但 v1 域简单（5 个），错的概率低
- 「积分制」不可逆，但因为是抽象概念，未来加「直接 RMB」只是新增映射

---

## 接受标准

- [ ] DB schema 第一版包含：users / token_ledger / model_config / agent / conversation / message / extracted_post / draft；用户态表含 user_id（除 admin/global 表，如 model_config）
- [ ] BaseRepository 提供 `findByOwner` 抽象
- [ ] BillingService 有完整事务 + 单测覆盖：余额不足、并发扣减、退款
- [ ] Admin 接口走独立 Guard，e2e 验证非 admin 访问 403

---

## 相关
- [ADR-001-tech-stack.md](./ADR-001-tech-stack.md)
- [ADR-003-model-routing.md](./ADR-003-model-routing.md)
