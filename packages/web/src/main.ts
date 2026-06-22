import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import { router } from './router'
import { useAuthStore } from './stores/auth'
import './style.css'

const app = createApp(App)
app.use(createPinia())
app.use(router)

// 把已存的 token 恢复到 store（必须在 router 守卫之前）
useAuthStore().restoreFromStorage()

app.mount('#app')
