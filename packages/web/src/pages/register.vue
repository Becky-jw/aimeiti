<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { readApiError } from '@/api/client'

const router = useRouter()
const auth = useAuthStore()

const form = reactive({ email: '', password: '', displayName: '' })
const loading = ref(false)
const errMsg = ref<string | null>(null)

async function submit() {
  errMsg.value = null
  if (!form.email || !form.password) {
    errMsg.value = '请填写邮箱与密码'
    return
  }
  if (form.password.length < 8) {
    errMsg.value = '密码至少 8 位'
    return
  }
  loading.value = true
  try {
    await auth.register({
      email: form.email.trim(),
      password: form.password,
      displayName: form.displayName.trim() || undefined,
    })
    router.replace('/')
  } catch (e) {
    errMsg.value = readApiError(e).message
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="flex min-h-screen items-center justify-center bg-slate-50 p-4">
    <form
      class="w-full max-w-md rounded-2xl bg-white p-8 shadow-lg"
      @submit.prevent="submit"
    >
      <h1 class="mb-2 text-2xl font-bold text-slate-900">注册 WorkBuddy</h1>
      <p class="mb-6 text-sm text-slate-500">已有账号？
        <RouterLink class="text-indigo-600 hover:underline" to="/login">直接登录</RouterLink>
      </p>

      <label class="mb-1 block text-sm font-medium text-slate-700">邮箱</label>
      <input
        v-model="form.email"
        type="email"
        autocomplete="email"
        class="mb-4 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-indigo-500"
      />

      <label class="mb-1 block text-sm font-medium text-slate-700">显示名（可选）</label>
      <input
        v-model="form.displayName"
        type="text"
        class="mb-4 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-indigo-500"
        placeholder="留空则取邮箱前缀"
      />

      <label class="mb-1 block text-sm font-medium text-slate-700">密码</label>
      <input
        v-model="form.password"
        type="password"
        autocomplete="new-password"
        class="mb-4 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-indigo-500"
        placeholder="至少 8 位"
      />

      <p v-if="errMsg" class="mb-3 rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-700">
        {{ errMsg }}
      </p>

      <button
        type="submit"
        :disabled="loading"
        class="w-full rounded-lg bg-indigo-600 py-2.5 font-medium text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {{ loading ? '注册中…' : '注册' }}
      </button>
    </form>
  </div>
</template>
