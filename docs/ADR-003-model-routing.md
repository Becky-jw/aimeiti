# ADR-003: AI 模型路由抽象

**Status**: Accepted
**Date**: 2026-06-22

---

## Context

v1 模型走 OpenAI 兼容协议直连。但即使「只支持 OpenAI 兼容」，仍需要：
- 同时配多个 base_url + api_key（OpenAI / DeepSeek / Moonshot / OneAPI 中转）
- 不同场景用不同模型（智能体 A 用 GPT-4o，智能体 B 用 DeepSeek-V3）
- 管理员热切换不需要重启服务
- 失败 fallback（主模型挂掉转备用）
- v2 加图像生成、embeddings、Anthropic Messages 协议时不大改

---

## Decision

### 1. 端口（Port）抽象

```ts
// packages/api/src/modules/ai/ports/chat-provider.port.ts
export interface ChatProviderPort {
  /** 一次性调用，返回最终结果 + usage */
  complete(req: ChatCompleteRequest): Promise<ChatCompleteResponse>

  /** 流式调用，返回 AsyncIterable<delta> + 最终 usage */
  stream(req: ChatCompleteRequest): AsyncIterable<ChatStreamEvent>
}

// packages/api/src/modules/ai/ports/image-provider.port.ts (v2 占位)
export interface ImageProviderPort {
  generate(req: ImageGenerateRequest): Promise<ImageGenerateResponse>
}
```

### 2. 唯一适配器（v1）

```ts
// packages/api/src/modules/ai/adapters/openai-compatible.adapter.ts
@Injectable()
export class OpenAICompatibleAdapter implements ChatProviderPort {
  constructor(
    private modelConfigService: ModelConfigService,
    private decryptionService: DecryptionService,
  ) {}

  async stream(req: ChatCompleteRequest): AsyncIterable<ChatStreamEvent> {
    const config = await this.modelConfigService.resolveByModelId(req.modelId)
    const client = new OpenAI({
      apiKey: this.decryptionService.decrypt(config.apiKey),
      baseURL: config.baseUrl,
    })
    // 流式调用 client.chat.completions.create({ stream: true, ... })
    // 翻译每个 chunk 成 ChatStreamEvent
    // 末尾注入 usage 事件
  }
}
```

### 3. 路由策略（哪个调用用哪个模型）

`AIRoutingService` 的输入：「上下文 + 用户 + 智能体」，输出：`modelId`。

优先级（高到低）：
1. **用户级 override**（v2 才有）
2. **智能体 override**（agent 表 `model_id` 字段）
3. **场景默认**（admin 配 `chat_default_model_id` / `image_default_model_id`）
4. **系统兜底**（`enabled=true` 的第一个 chat 模型）

```ts
@Injectable()
export class AIRoutingService {
  async resolve(ctx: RoutingContext): Promise<ResolvedModel> {
    // 1. agent override
    if (ctx.agentId) {
      const agent = await this.agentRepo.findOne(ctx.agentId)
      if (agent.modelId) return this.modelConfigService.get(agent.modelId)
    }
    // 2. 场景默认
    const sceneKey = ctx.scene === 'image' ? 'image_default_model_id' : 'chat_default_model_id'
    const settings = await this.systemSettingsService.get(sceneKey)
    if (settings) return this.modelConfigService.get(settings.value)
    // 3. 兜底
    return this.modelConfigService.findFirstEnabled(ctx.scene)
  }
}
```

### 4. 热切换（≤ 60s）

- `ModelConfigService` 内置 60s TTL 内存缓存（`cache-manager`）
- Admin 改配置后**主动 invalidate**：发 `model.config.changed` 事件
- 所有节点监听 → 清缓存（v1 单实例不需要分布式，预留事件接口）

### 5. 失败处理

| 错误 | 行为 |
|------|------|
| 4xx（key 错 / 余额）| 立即抛 `UpstreamConfigError`，告诉用户「模型不可用，联系管理员」 |
| 429（限流）| 退避重试 1 次，仍失败转 fallback 模型（如配置过） |
| 5xx / 网络 | 重试 1 次，仍失败转 fallback 模型 |
| 流式中断 | 已收到的 chunks 落库，标记 `partial`，向用户提示「响应被中断」 |

### 6. usage 解析（计费的关键）

OpenAI 兼容 API **流式默认不返回 usage**，需要：
- 请求时加 `stream_options: { include_usage: true }`（OpenAI / DeepSeek 都支持）
- 不支持的中转站：本地用 `tiktoken` 估算 + 标记 `usage_estimated=true`

---

## Options Considered

### A. 直接在每个 service 里 new OpenAI()【拒绝】
- 简单粗暴，但 key/url 散在代码里，热切换、加密都做不了

### B. 端口 + 适配器 + 路由【选用】
- 多一层抽象，但隔离了"业务逻辑"与"模型怎么调"
- v2 加 Anthropic / Gemini / 本地模型只加适配器，路由不变
- 与 v1「只有 OpenAI 兼容」的简化诉求兼容（只实现一个适配器）

### C. 抄 NanoClaw bridge 风格
- bridge 层做 SSE 翻译 + circuit breaker，对 v1 过重
- v1 用直连足够，电路熔断机制 v2 上量后再加

---

## Consequences

### 变得容易
- v2 加新协议（Anthropic Messages / Gemini）只新增适配器
- v2 加 fallback 链 / A/B 测试只动 RoutingService
- 管理员配置和业务代码彻底解耦

### 变得困难
- 类型链路长一点：`ChatRequestDto → ResolvedModel → AdapterCall → Stream`
- usage 在不同协议下格式不同，要在适配器层归一化

### 反悔成本
- 端口接口签名改了所有适配器一起改。**缓解**：v1 端口只暴露 stream/complete 两个方法，争议小

---

## 接受标准

- [ ] `OpenAICompatibleAdapter` 单测：流式、非流式、429、5xx
- [ ] `AIRoutingService` 单测：四级优先级
- [ ] Admin 后台改模型配置 → 60 秒内新会话生效（e2e）
- [ ] Admin 切换 base_url（OpenAI → DeepSeek）→ 不需要重启服务

---

## 相关
- [ADR-002-multitenant-token-billing.md](./ADR-002-multitenant-token-billing.md)
- [ADR-004-content-fetch.md](./ADR-004-content-fetch.md)
