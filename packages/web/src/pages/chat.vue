<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { agentsApi } from '@/api/agents'
import { conversationsApi } from '@/api/conversations'
import { readApiError } from '@/api/client'
import { streamChat } from '@/api/chat-stream'
import { useAuthStore } from '@/stores/auth'
import type { AgentDto, ChatStreamEvent, ConversationDto, MessageDto } from '@workbuddy/shared-types'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

const agent = ref<AgentDto | null>(null)
const conversations = ref<ConversationDto[]>([])
const activeConversationId = ref<string | null>(null)
const messages = ref<MessageDto[]>([])
const draft = ref('')
const loading = ref(false)
const streaming = ref(false)
const error = ref<string | null>(null)
const assistantMessageId = ref<string | null>(null)

const agentId = computed(() => String(route.params.agentId ?? ''))
const activeConversation = computed(() => conversations.value.find((item) => item.id === activeConversationId.value) ?? null)

function logout() {
  auth.clear()
  router.replace('/login')
}

async function loadAgentAndConversations() {
  loading.value = true
  error.value = null
  try {
    await auth.refreshMe()
    const allAgents = await agentsApi.list()
    agent.value = allAgents.find((item) => item.id === agentId.value) ?? null
    if (!agent.value) throw new Error('智能体不存在或已停用。')
    conversations.value = await conversationsApi.list(agentId.value)
    const saved = localStorage.getItem(`wb.activeConversation.${agentId.value}`)
    activeConversationId.value = conversations.value.find((item) => item.id === saved)?.id ?? conversations.value[0]?.id ?? null
    await loadMessages()
  } catch (err) {
    error.value = readApiError(err).message
  } finally {
    loading.value = false
  }
}

async function loadMessages() {
  if (!activeConversationId.value) {
    messages.value = []
    return
  }
  messages.value = await conversationsApi.messages(activeConversationId.value)
  localStorage.setItem(`wb.activeConversation.${agentId.value}`, activeConversationId.value)
}

async function newConversation() {
  if (!agent.value) return
  const created = await conversationsApi.create({ agentId: agent.value.id })
  conversations.value = [created, ...conversations.value]
  activeConversationId.value = created.id
  await loadMessages()
}

async function sendMessage() {
  const content = draft.value.trim()
  if (!content || !agent.value || streaming.value) return

  error.value = null
  streaming.value = true
  draft.value = ''
  const localConversationId = activeConversationId.value ?? undefined
  messages.value.push({
    id: `local-user-${Date.now()}`,
    conversationId: localConversationId ?? '',
    role: 'user',
    content,
    errorMessage: null,
    promptTokens: null,
    completionTokens: null,
    modelConfigId: null,
    createdAt: new Date().toISOString(),
  })

  try {
    await streamChat({ conversationId: localConversationId, agentId: agent.value.id, content }, handleStreamEvent)
    await Promise.all([loadConversationsOnly(), loadMessages(), auth.refreshMe()])
  } catch (err) {
    error.value = readApiError(err).message
  } finally {
    streaming.value = false
    assistantMessageId.value = null
  }
}

async function loadConversationsOnly() {
  conversations.value = await conversationsApi.list(agentId.value)
}

function handleStreamEvent(event: ChatStreamEvent) {
  if (event.type === 'conversation') {
    activeConversationId.value = event.conversationId
    localStorage.setItem(`wb.activeConversation.${agentId.value}`, event.conversationId)
  } else if (event.type === 'message') {
    assistantMessageId.value = event.messageId
    messages.value.push({
      id: event.messageId,
      conversationId: activeConversationId.value ?? '',
      role: event.role,
      content: '',
      errorMessage: null,
      promptTokens: null,
      completionTokens: null,
      modelConfigId: null,
      createdAt: new Date().toISOString(),
    })
  } else if (event.type === 'delta') {
    const msg = messages.value.find((item) => item.id === assistantMessageId.value)
    if (msg) msg.content += event.content
  } else if (event.type === 'usage') {
    const msg = messages.value.find((item) => item.id === assistantMessageId.value)
    if (msg) {
      msg.promptTokens = event.promptTokens
      msg.completionTokens = event.completionTokens
    }
    if (auth.user) auth.user.tokenBalance = event.balanceAfter
  } else if (event.type === 'error') {
    const msg = messages.value.find((item) => item.id === assistantMessageId.value)
    if (msg) msg.errorMessage = event.message
    error.value = event.message
  }
}

watch(() => route.params.agentId, loadAgentAndConversations)
onMounted(loadAgentAndConversations)
</script>

<template>
  <div class="flex h-screen flex-col bg-slate-50">
    <header class="flex items-center justify-between border-b bg-white px-6 py-3 shadow-sm">
      <div class="flex items-center gap-3">
        <RouterLink to="/" class="text-lg font-bold text-indigo-600">WorkBuddy</RouterLink>
        <span v-if="agent" class="text-sm text-slate-500">{{ agent.avatar }} {{ agent.displayName }}</span>
      </div>
      <div class="flex items-center gap-4 text-sm">
        <span class="text-slate-500">余额：<b class="text-indigo-600">{{ auth.user?.tokenBalance ?? '—' }}</b></span>
        <RouterLink v-if="auth.isAdmin" to="/admin" class="text-amber-700 hover:underline">管理员后台</RouterLink>
        <button class="rounded-md border border-slate-300 px-3 py-1 text-slate-600 hover:bg-slate-100" @click="logout">退出</button>
      </div>
    </header>

    <main class="flex min-h-0 flex-1">
      <aside class="w-72 border-r bg-white p-4">
        <button class="mb-4 w-full rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50" :disabled="loading || streaming" @click="newConversation">
          新建会话
        </button>
        <div class="space-y-2">
          <button
            v-for="item in conversations"
            :key="item.id"
            class="w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-100"
            :class="item.id === activeConversationId ? 'bg-indigo-50 text-indigo-700' : 'text-slate-700'"
            @click="activeConversationId = item.id; loadMessages()"
          >
            <div class="truncate font-medium">{{ item.title }}</div>
            <div class="text-xs text-slate-400">{{ new Date(item.lastActiveAt).toLocaleString() }}</div>
          </button>
          <p v-if="!conversations.length" class="text-sm text-slate-400">暂无会话，直接发送消息即可创建。</p>
        </div>
      </aside>

      <section class="flex min-w-0 flex-1 flex-col">
        <div class="border-b bg-white px-6 py-4">
          <h1 class="font-semibold text-slate-900">{{ activeConversation?.title ?? agent?.displayName ?? '聊天' }}</h1>
          <p class="mt-1 text-sm text-slate-500">AI 输出按纯文本渲染；生成失败不会扣费。</p>
        </div>

        <div class="min-h-0 flex-1 space-y-4 overflow-y-auto p-6">
          <div v-if="error" class="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{{ error }}</div>
          <p v-if="loading" class="text-sm text-slate-500">加载中...</p>
          <div v-for="message in messages" :key="message.id" class="flex" :class="message.role === 'user' ? 'justify-end' : 'justify-start'">
            <div class="max-w-3xl whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-7" :class="message.role === 'user' ? 'bg-indigo-600 text-white' : 'bg-white text-slate-800 shadow-sm'">
              {{ message.content || (message.role === 'assistant' && streaming ? '思考中...' : '') }}
              <div v-if="message.errorMessage" class="mt-2 text-xs text-red-500">{{ message.errorMessage }}</div>
              <div v-if="message.promptTokens !== null" class="mt-2 text-xs opacity-60">
                usage: {{ message.promptTokens }} / {{ message.completionTokens }}
              </div>
            </div>
          </div>
        </div>

        <form class="border-t bg-white p-4" @submit.prevent="sendMessage">
          <label class="sr-only" for="chat-draft">输入消息</label>
          <div class="flex gap-3">
            <textarea id="chat-draft" v-model="draft" class="min-h-16 flex-1 resize-none rounded-xl border border-slate-300 px-4 py-3 text-sm focus:border-indigo-500 focus:outline-none" placeholder="输入你的创作需求..." :disabled="streaming" @keydown.ctrl.enter.prevent="sendMessage" />
            <button class="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-medium text-white disabled:opacity-50" :disabled="streaming || !draft.trim()" type="submit">
              {{ streaming ? '生成中' : '发送' }}
            </button>
          </div>
        </form>
      </section>
    </main>
  </div>
</template>
