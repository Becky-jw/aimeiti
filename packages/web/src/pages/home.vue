<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { agentsApi } from '@/api/agents'
import { readApiError } from '@/api/client'
import { useAuthStore } from '@/stores/auth'
import type { AgentDto } from '@workbuddy/shared-types'

const auth = useAuthStore()
const router = useRouter()
const agents = ref<AgentDto[]>([])
const loading = ref(false)
const error = ref<string | null>(null)

onMounted(async () => {
  loading.value = true
  try {
    await auth.refreshMe()
    agents.value = await agentsApi.list()
  } catch (err) {
    error.value = readApiError(err).message
  } finally {
    loading.value = false
  }
})

function logout() {
  auth.clear()
  router.replace('/login')
}
</script>

<template>
  <div class="flex min-h-screen flex-col bg-slate-50">
    <header class="flex items-center justify-between border-b bg-white px-6 py-3 shadow-sm">
      <div class="flex items-center gap-3">
        <span class="text-lg font-bold text-indigo-600">WorkBuddy</span>
        <span class="text-xs text-slate-400">v0.1 (W3 会话)</span>
      </div>
      <div class="flex items-center gap-4 text-sm">
        <span class="text-slate-500">
          余额：<b class="text-indigo-600">{{ auth.user?.tokenBalance ?? '—' }}</b> token
        </span>
        <RouterLink
          v-if="auth.isAdmin"
          to="/admin"
          class="rounded-md bg-amber-100 px-3 py-1 text-amber-700 hover:bg-amber-200"
        >
          管理员后台
        </RouterLink>
        <span class="text-slate-700">{{ auth.user?.displayName }}</span>
        <button
          class="rounded-md border border-slate-300 px-3 py-1 text-slate-600 hover:bg-slate-100"
          @click="logout"
        >
          退出
        </button>
      </div>
    </header>

    <main class="mx-auto w-full max-w-6xl flex-1 px-6 py-8">
      <section class="mb-8">
        <h1 class="text-3xl font-bold text-slate-900">选择一个智能体开始创作</h1>
        <p class="mt-2 text-slate-500">
          v1 预置系统智能体，不开放用户自定义。每个智能体可由管理员绑定不同模型。
        </p>
      </section>

      <div v-if="error" class="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        {{ error }}
      </div>
      <p v-if="loading" class="text-slate-500">加载智能体中...</p>
      <div v-else class="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <RouterLink
          v-for="agent in agents"
          :key="agent.id"
          :to="`/chat/${agent.id}`"
          class="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md"
        >
          <div class="mb-4 text-4xl">{{ agent.avatar }}</div>
          <h2 class="font-semibold text-slate-900 group-hover:text-indigo-600">{{ agent.displayName }}</h2>
          <p class="mt-2 line-clamp-3 text-sm leading-6 text-slate-500">{{ agent.description }}</p>
          <p class="mt-4 text-xs text-slate-400">{{ agent.modelConfigId ? '已绑定专属模型' : '使用默认 Chat 模型' }}</p>
        </RouterLink>
      </div>
    </main>
  </div>
</template>
