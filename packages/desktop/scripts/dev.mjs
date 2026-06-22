// dev.mjs: 等 Vite 端口起来再启 Electron。
// 为什么不用 wait-on / concurrently？少一个依赖，少一个版本漂移点。
import { spawn } from 'node:child_process'
import { execSync } from 'node:child_process'
import { createRequire } from 'node:module'
import net from 'node:net'
import path from 'node:path'
import url from 'node:url'

const HERE = path.dirname(url.fileURLToPath(import.meta.url))
const require = createRequire(import.meta.url)
const ROOT = path.resolve(HERE, '..')
const DEV_URL = process.env.ELECTRON_DEV_URL ?? 'http://localhost:5173'
const port = Number(new URL(DEV_URL).port || 5173)
const host = new URL(DEV_URL).hostname

function probe(port, host) {
  return new Promise((resolve) => {
    const sock = net.createConnection({ port, host })
    sock.once('connect', () => {
      sock.end()
      resolve(true)
    })
    sock.once('error', () => resolve(false))
  })
}

async function waitFor(port, host, timeoutMs = 60_000) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    if (await probe(port, host)) return true
    await new Promise((r) => setTimeout(r, 400))
  }
  return false
}

console.log('[desktop dev] compiling main + preload (tsc)...')
execSync('pnpm run build:main', { stdio: 'inherit', cwd: ROOT })

console.log(`[desktop dev] waiting for web at ${DEV_URL}...`)
const ok = await waitFor(port, host)
if (!ok) {
  console.error('[desktop dev] web dev server not reachable. Did you start `pnpm dev:web`?')
  process.exit(1)
}

console.log('[desktop dev] launching electron')
const electronBin = String(require('electron')).trim()
const child = spawn(electronBin, ['.'], {
  stdio: 'inherit',
  cwd: ROOT,
  env: { ...process.env, ELECTRON_DEV_URL: DEV_URL },
})
child.on('error', (err) => {
  console.error('[desktop dev] failed to launch electron:', err)
  process.exit(1)
})
child.on('exit', (code) => process.exit(code ?? 0))
