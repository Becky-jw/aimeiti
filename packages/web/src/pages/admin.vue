<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useAuthStore } from '@/stores/auth'
import { agentsApi } from '@/api/agents'
import { modelConfigApi } from '@/api/model-config'
import { readApiError } from '@/api/client'
import type {
  AgentDto,
  CreateModelConfigRequest,
  ModelConfigDto,
  ModelProvider,
  ModelType,
  SystemSettingsDto,
  TestModelConfigResponse,
} from '@workbuddy/shared-types'

const auth = useAuthStore()

const models = ref<ModelConfigDto[]>([])
const agents = ref<AgentDto[]>([])
const settings = ref<SystemSettingsDto>({ chatDefaultModelId: null, imageDefaultModelId: null })
const loading = ref(false)
const saving = ref(false)
const error = ref<string | null>(null)
const notice = ref<string | null>(null)
const editingId = ref<string | null>(null)
const testingId = ref<string | null>(null)
const testResult = ref<TestModelConfigResponse | null>(null)

const form = reactive<CreateModelConfigRequest>({
  name: '',
  displayName: '',
  type: 'chat',
  provider: 'openai-compatible',
  baseUrl: '',
  apiKey: '',
  modelId: '',
  inputPricePer1kTokens: 0,
  outputPricePer1kTokens: 0,
  enabled: true,
})

const enabledChatModels = computed(() => models.value.filter((m) => m.enabled && m.type === 'chat'))
const enabledImageModels = computed(() => models.value.filter((m) => m.enabled && m.type === 'image'))
const editing = computed(() => models.value.find((m) => m.id === editingId.value) ?? null)

function resetForm() {
  editingId.value = null
  form.name = ''
  form.displayName = ''
  form.type = 'chat'
  form.provider = 'openai-compatible'
  form.baseUrl = ''
  form.apiKey = ''
  form.modelId = ''
  form.inputPricePer1kTokens = 0
  form.outputPricePer1kTokens = 0
  form.enabled = true
}

function editModel(model: ModelConfigDto) {
  editingId.value = model.id
  form.name = model.name
  form.displayName = model.displayName
  form.type = model.type
  form.provider = model.provider
  form.baseUrl = model.baseUrl
  form.apiKey = ''
  form.modelId = model.modelId
  form.inputPricePer1kTokens = model.inputPricePer1kTokens
  form.outputPricePer1kTokens = model.outputPricePer1kTokens
  form.enabled = model.enabled
}

async function load() {
  loading.value = true
  error.value = null
  try {
    const [modelRows, systemSettings, agentRows] = await Promise.all([
      modelConfigApi.list(),
      modelConfigApi.getSettings(),
      agentsApi.listAdmin(),
    ])
    models.value = modelRows
    settings.value = systemSettings
    agents.value = agentRows
  } catch (err) {
    error.value = readApiError(err).message
  } finally {
    loading.value = false
  }
}

async function saveModel() {
  saving.value = true
  error.value = null
  notice.value = null
  try {
    if (editingId.value) {
      const apiKey = form.apiKey.trim()
      await modelConfigApi.update({
        id: editingId.value,
        name: form.name,
        displayName: form.displayName,
        type: form.type,
        provider: form.provider,
        baseUrl: form.baseUrl,
        modelId: form.modelId,
        inputPricePer1kTokens: Number(form.inputPricePer1kTokens),
        outputPricePer1kTokens: Number(form.outputPricePer1kTokens),
        enabled: form.enabled,
        ...(apiKey ? { apiKey } : {}),
      })
      notice.value = '模型配置已更新。'
    } else {
      await modelConfigApi.create({
        ...form,
        inputPricePer1kTokens: Number(form.inputPricePer1kTokens),
        outputPricePer1kTokens: Number(form.outputPricePer1kTokens),
      })
      notice.value = '模型配置已创建。'
    }
    resetForm()
    await load()
  } catch (err) {
    error.value = readApiError(err).message
  } finally {
    form.apiKey = ''
    saving.value = false
  }
}

async function removeModel(model: ModelConfigDto) {
  if (!window.confirm(`确定删除模型「${model.displayName}」？`)) return
  error.value = null
  notice.value = null
  try {
    await modelConfigApi.remove(model.id)
    notice.value = '模型配置已删除。'
    await load()
  } catch (err) {
    error.value = readApiError(err).message
  }
}

async function saveSettings() {
  saving.value = true
  error.value = null
  notice.value = null
  try {
    settings.value = await modelConfigApi.updateSettings({
      chatDefaultModelId: settings.value.chatDefaultModelId || null,
      imageDefaultModelId: settings.value.imageDefaultModelId || null,
    })
    notice.value = '默认模型已保存。'
  } catch (err) {
    error.value = readApiError(err).message
  } finally {
    saving.value = false
  }
}

async function testModel(model: ModelConfigDto) {
  testingId.value = model.id
  testResult.value = null
  error.value = null
  notice.value = null
  try {
    testResult.value = await modelConfigApi.test(model.id)
    notice.value = `连接测试成功：${testResult.value.latencyMs}ms。`
  } catch (err) {
    error.value = readApiError(err).message
  } finally {
    testingId.value = null
  }
}

async function saveAgent(agent: AgentDto) {
  saving.value = true
  error.value = null
  notice.value = null
  try {
    await agentsApi.updateModel(agent.id, {
      modelConfigId: agent.modelConfigId || null,
      enabled: agent.enabled,
    })
    notice.value = '智能体模型绑定已保存。'
    agents.value = await agentsApi.listAdmin()
  } catch (err) {
    error.value = readApiError(err).message
  } finally {
    saving.value = false
  }
}

onMounted(load)
</script>

<template>
  <div class="min-h-screen bg-slate-50 p-8">
    <header class="mb-6 flex items-center justify-between">
      <div>
        <h1 class="text-2xl font-bold text-slate-900">管理员后台</h1>
        <p class="mt-1 text-sm text-slate-500">
          当前管理员：<b>{{ auth.user?.displayName }}</b>（{{ auth.user?.email }}）
        </p>
      </div>
      <RouterLink to="/" class="text-sm text-indigo-600 hover:underline">← 返回首页</RouterLink>
    </header>

    <div v-if="error" class="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
      {{ error }}
    </div>
    <div v-if="notice" class="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
      {{ notice }}
    </div>

    <section class="mb-6 rounded-2xl bg-white p-6 shadow">
      <div class="mb-4 flex items-center justify-between">
        <h2 class="text-lg font-semibold text-slate-900">系统默认模型</h2>
        <button class="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50" :disabled="saving" @click="saveSettings">
          保存默认模型
        </button>
      </div>
      <div class="grid gap-4 md:grid-cols-2">
        <label class="block text-sm font-medium text-slate-700">
          Chat 默认模型
          <select v-model="settings.chatDefaultModelId" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2">
            <option :value="null">未设置（使用第一个启用模型）</option>
            <option v-for="model in enabledChatModels" :key="model.id" :value="model.id">
              {{ model.displayName }} / {{ model.modelId }}
            </option>
          </select>
        </label>
        <label class="block text-sm font-medium text-slate-700">
          Image 默认模型
          <select v-model="settings.imageDefaultModelId" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2">
            <option :value="null">未设置</option>
            <option v-for="model in enabledImageModels" :key="model.id" :value="model.id">
              {{ model.displayName }} / {{ model.modelId }}
            </option>
          </select>
        </label>
      </div>
    </section>

    <section class="mb-6 rounded-2xl bg-white p-6 shadow">
      <h2 class="mb-4 text-lg font-semibold text-slate-900">智能体模型绑定</h2>
      <p class="mb-4 text-sm text-slate-500">为空时使用系统 Chat 默认模型；只能绑定已启用的 chat 模型。</p>
      <div class="grid gap-3 md:grid-cols-2">
        <div v-for="agent in agents" :key="agent.id" class="rounded-xl border border-slate-200 p-4">
          <div class="mb-3 flex items-start gap-3">
            <span class="text-2xl">{{ agent.avatar }}</span>
            <div class="min-w-0 flex-1">
              <div class="font-medium text-slate-900">{{ agent.displayName }}</div>
              <div class="text-xs text-slate-400">{{ agent.slug }}</div>
              <p class="mt-1 line-clamp-2 text-sm text-slate-500">{{ agent.description }}</p>
            </div>
          </div>
          <label class="block text-sm font-medium text-slate-700">
            绑定模型
            <select v-model="agent.modelConfigId" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2">
              <option :value="null">使用系统默认 Chat 模型</option>
              <option v-for="model in enabledChatModels" :key="model.id" :value="model.id">
                {{ model.displayName }} / {{ model.modelId }}
              </option>
            </select>
          </label>
          <div class="mt-3 flex items-center justify-between">
            <label class="flex items-center gap-2 text-sm text-slate-700">
              <input v-model="agent.enabled" type="checkbox" class="h-4 w-4" />
              广场启用
            </label>
            <button class="rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50" :disabled="saving" @click="saveAgent(agent)">
              保存绑定
            </button>
          </div>
        </div>
      </div>
    </section>

    <section class="mb-6 rounded-2xl bg-white p-6 shadow">
      <h2 class="mb-4 text-lg font-semibold text-slate-900">{{ editing ? '编辑模型配置' : '创建模型配置' }}</h2>
      <form class="grid gap-4 md:grid-cols-2" @submit.prevent="saveModel">
        <label class="block text-sm font-medium text-slate-700">
          内部名称
          <input v-model.trim="form.name" required maxlength="80" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" placeholder="deepseek-chat-main" />
        </label>
        <label class="block text-sm font-medium text-slate-700">
          显示名
          <input v-model.trim="form.displayName" required maxlength="120" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" placeholder="DeepSeek Chat 主模型" />
        </label>
        <label class="block text-sm font-medium text-slate-700">
          类型
          <select v-model="form.type" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2">
            <option value="chat">chat</option>
            <option value="image">image</option>
          </select>
        </label>
        <label class="block text-sm font-medium text-slate-700">
          Provider
          <select v-model="form.provider" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2">
            <option value="openai-compatible">openai-compatible</option>
          </select>
        </label>
        <label class="block text-sm font-medium text-slate-700 md:col-span-2">
          Base URL
          <input v-model.trim="form.baseUrl" required class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" placeholder="https://api.deepseek.com/v1" />
        </label>
        <label class="block text-sm font-medium text-slate-700">
          API Key
          <input v-model="form.apiKey" :required="!editing" type="password" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" :placeholder="editing ? '留空保留旧 key' : 'sk-...'" />
          <span v-if="editing" class="mt-1 block text-xs text-slate-500">当前：{{ editing.maskedApiKey || '未设置' }}</span>
        </label>
        <label class="block text-sm font-medium text-slate-700">
          Model ID
          <input v-model.trim="form.modelId" required maxlength="160" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" placeholder="deepseek-chat" />
        </label>
        <label class="block text-sm font-medium text-slate-700">
          Input 价格 / 1k tokens
          <input v-model.number="form.inputPricePer1kTokens" required min="0" type="number" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
        </label>
        <label class="block text-sm font-medium text-slate-700">
          Output 价格 / 1k tokens
          <input v-model.number="form.outputPricePer1kTokens" required min="0" type="number" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
        </label>
        <label class="flex items-center gap-2 text-sm font-medium text-slate-700">
          <input v-model="form.enabled" type="checkbox" class="h-4 w-4" />
          启用
        </label>
        <div class="flex gap-3 md:col-span-2">
          <button class="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50" :disabled="saving" type="submit">
            {{ editing ? '保存修改' : '创建模型' }}
          </button>
          <button class="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700" type="button" @click="resetForm">
            取消
          </button>
        </div>
      </form>
    </section>

    <section class="rounded-2xl bg-white p-6 shadow">
      <h2 class="mb-4 text-lg font-semibold text-slate-900">模型配置列表</h2>
      <p v-if="loading" class="text-sm text-slate-500">加载中...</p>
      <p v-else-if="!models.length" class="text-sm text-slate-500">还没有模型配置。</p>
      <div v-else class="overflow-x-auto">
        <table class="min-w-full text-left text-sm">
          <thead class="border-b text-slate-500">
            <tr>
              <th class="py-2 pr-4">模型</th>
              <th class="py-2 pr-4">类型</th>
              <th class="py-2 pr-4">Base URL</th>
              <th class="py-2 pr-4">Key</th>
              <th class="py-2 pr-4">价格</th>
              <th class="py-2 pr-4">状态</th>
              <th class="py-2 pr-4">操作</th>
            </tr>
          </thead>
          <tbody class="divide-y">
            <tr v-for="model in models" :key="model.id">
              <td class="py-3 pr-4">
                <div class="font-medium text-slate-900">{{ model.displayName }}</div>
                <div class="text-xs text-slate-500">{{ model.name }} / {{ model.modelId }}</div>
              </td>
              <td class="py-3 pr-4">{{ model.type }}</td>
              <td class="max-w-xs truncate py-3 pr-4">{{ model.baseUrl }}</td>
              <td class="py-3 pr-4">{{ model.maskedApiKey || '—' }}</td>
              <td class="py-3 pr-4">{{ model.inputPricePer1kTokens }} / {{ model.outputPricePer1kTokens }}</td>
              <td class="py-3 pr-4">
                <span :class="model.enabled ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'" class="rounded-full px-2 py-1 text-xs">
                  {{ model.enabled ? '启用' : '停用' }}
                </span>
              </td>
              <td class="space-x-2 py-3 pr-4">
                <button class="text-indigo-600 hover:underline" @click="editModel(model)">编辑</button>
                <button class="text-slate-600 hover:underline disabled:opacity-50" :disabled="testingId === model.id" @click="testModel(model)">测试</button>
                <button class="text-red-600 hover:underline" @click="removeModel(model)">删除</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-if="testResult" class="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-700">
        测试成功：{{ testResult.modelId }}，{{ testResult.latencyMs }}ms，usage {{ testResult.usage.promptTokens }} / {{ testResult.usage.completionTokens }}。
      </div>
    </section>
  </div>
</template>
