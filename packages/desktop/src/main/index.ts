import { app, BrowserWindow, shell } from 'electron'
import { join } from 'node:path'

// tsconfig 里 module=CommonJS，__dirname 由 Node 注入。改 ESM 时再用 import.meta 兜底。
const HERE = __dirname

const DEV_URL = process.env.ELECTRON_DEV_URL ?? 'http://localhost:5173'
const IS_DEV = !app.isPackaged

let mainWindow: BrowserWindow | null = null

async function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 960,
    minHeight: 600,
    title: 'WorkBuddy',
    backgroundColor: '#f8fafc',
    webPreferences: {
      preload: join(HERE, '..', 'preload', 'index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })

  // 外链统一在系统浏览器打开（防止应用内被劫持）
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url).catch(() => {})
    return { action: 'deny' }
  })

  if (IS_DEV) {
    await mainWindow.loadURL(DEV_URL)
    mainWindow.webContents.openDevTools({ mode: 'detach' })
  } else {
    // packaged：app.asar/dist-web/index.html （build 阶段会把 web/dist 拷过来）
    await mainWindow.loadFile(join(HERE, '..', '..', 'dist-web', 'index.html'))
  }

  mainWindow.on('closed', () => {
    mainWindow = null
  })
}

app.whenReady().then(async () => {
  await createMainWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      void createMainWindow()
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
