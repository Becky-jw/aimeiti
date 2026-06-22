import { contextBridge } from 'electron'

// W1 阶段 preload 只暴露最小信息，后续 batch 接抓取适配器时这里会扩。
contextBridge.exposeInMainWorld('workbuddy', {
  isDesktop: true,
  versions: {
    electron: process.versions.electron,
    node: process.versions.node,
    chrome: process.versions.chrome,
  },
})
