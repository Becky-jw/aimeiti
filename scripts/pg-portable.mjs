#!/usr/bin/env node
/**
 * 便携版 Postgres 16 启停脚本（跨 Docker fallback）。
 *
 * 用法：
 *   node scripts/pg-portable.mjs init     # 解压 zip、init data dir、创建 workbuddy DB
 *   node scripts/pg-portable.mjs start    # 启动 PG 后台进程，监听 5433
 *   node scripts/pg-portable.mjs stop     # 停 PG
 *   node scripts/pg-portable.mjs status   # 看 PG 状态
 *   node scripts/pg-portable.mjs reset    # 删 data dir 重新 init（开发期用）
 */
import { execSync } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync, appendFileSync, rmSync } from 'node:fs'
import path from 'node:path'
import url from 'node:url'

const HERE = path.dirname(url.fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..')

const TOOLS = path.join(ROOT, '.tools')
const ZIP = path.join(TOOLS, 'pgsql.zip')
// EDB zip 解压后里面是 pgsql/ 目录
const PG_DIR = path.join(TOOLS, 'pgsql')
const PG_BIN = path.join(PG_DIR, 'bin')
const DATA_DIR = path.join(TOOLS, 'pg-data')
const LOG_FILE = path.join(TOOLS, 'pg.log')
const PORT = 5433
const SUPERUSER = 'workbuddy'
const PASSWORD = 'workbuddy_dev_pwd'
const DB_NAME = 'workbuddy'
const PWFILE = path.join(TOOLS, '.pgpass-tmp')

function exists(p) {
  try {
    return existsSync(p)
  } catch {
    return false
  }
}

function ensurePgUnzipped() {
  if (exists(path.join(PG_BIN, 'pg_ctl.exe'))) return
  if (!exists(ZIP)) {
    console.error(`✗ ${ZIP} not found. Did the download finish?`)
    process.exit(1)
  }
  console.log('• Extracting pgsql.zip → .tools/pgsql/ ...')
  // EDB zip 顶层是 pgsql/ 目录，直接解压到 TOOLS 即可
  execSync(`powershell -NoProfile -Command "Expand-Archive -Force -Path '${ZIP}' -DestinationPath '${TOOLS}'"`, {
    stdio: 'inherit',
  })
  if (!exists(path.join(PG_BIN, 'pg_ctl.exe'))) {
    console.error('✗ Extraction completed but pg_ctl.exe not found.')
    process.exit(1)
  }
  console.log('  ✓ extracted.')
}

function pg(bin) {
  return path.join(PG_BIN, bin + '.exe')
}

function runCapture(cmd, opts = {}) {
  return execSync(cmd, { stdio: 'pipe', encoding: 'utf8', ...opts })
}

function isRunning() {
  if (!exists(DATA_DIR)) return false
  try {
    const out = runCapture(`"${pg('pg_ctl')}" status -D "${DATA_DIR}"`)
    return /server is running/i.test(out)
  } catch {
    return false
  }
}

function cmdInit() {
  ensurePgUnzipped()

  if (exists(DATA_DIR)) {
    console.log('• data dir already exists, skipping initdb.')
  } else {
    mkdirSync(DATA_DIR, { recursive: true })
    writeFileSync(PWFILE, PASSWORD, 'utf8')
    console.log('• initdb ...')
    execSync(
      `"${pg('initdb')}" -D "${DATA_DIR}" -U ${SUPERUSER} --auth=md5 --pwfile="${PWFILE}" --encoding=UTF8 --locale=C`,
      { stdio: 'inherit' },
    )
    rmSync(PWFILE, { force: true })
    // 改 postgresql.conf：监听 5433，仅本机
    const conf = path.join(DATA_DIR, 'postgresql.conf')
    const extra = [
      '',
      '# workbuddy portable',
      `listen_addresses = '127.0.0.1'`,
      `port = ${PORT}`,
      `unix_socket_directories = ''`,
      '',
    ].join('\n')
    appendFileSync(conf, extra, 'utf8')
    console.log('  ✓ initdb done.')
  }

  if (!isRunning()) cmdStart()

  // 创建数据库（幂等）
  console.log(`• ensure database "${DB_NAME}" exists ...`)
  const env = { ...process.env, PGPASSWORD: PASSWORD }
  try {
    const exists = runCapture(
      `"${pg('psql')}" -h 127.0.0.1 -p ${PORT} -U ${SUPERUSER} -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname='${DB_NAME}'"`,
      { env },
    ).trim() === '1'
    if (exists) {
      console.log('  ✓ database already exists.')
    } else {
      execSync(
        `"${pg('createdb')}" -h 127.0.0.1 -p ${PORT} -U ${SUPERUSER} ${DB_NAME}`,
        { env, stdio: 'inherit' },
      )
      console.log('  ✓ database created.')
    }
  } catch (e) {
    console.error('✗ failed to ensure database:', e.message)
    process.exit(1)
  }

  console.log('\n✅ Portable Postgres ready.')
  console.log(`   DATABASE_URL=postgres://${SUPERUSER}:${PASSWORD}@127.0.0.1:${PORT}/${DB_NAME}`)
}

function cmdStart() {
  ensurePgUnzipped()
  if (!exists(DATA_DIR)) {
    console.error('✗ data dir missing. Run `node scripts/pg-portable.mjs init` first.')
    process.exit(1)
  }
  if (isRunning()) {
    console.log('• PG already running.')
    return
  }
  console.log('• starting PG ...')
  execSync(
    `"${pg('pg_ctl')}" start -D "${DATA_DIR}" -l "${LOG_FILE}" -w -o "-p ${PORT}"`,
    { stdio: 'inherit' },
  )
  console.log('  ✓ PG up on 127.0.0.1:' + PORT)
}

function cmdStop() {
  if (!exists(path.join(PG_BIN, 'pg_ctl.exe'))) {
    console.log('• pg_ctl not present, nothing to stop.')
    return
  }
  if (!isRunning()) {
    console.log('• PG not running.')
    return
  }
  console.log('• stopping PG ...')
  execSync(`"${pg('pg_ctl')}" stop -D "${DATA_DIR}" -m fast`, { stdio: 'inherit' })
  console.log('  ✓ stopped.')
}

function cmdStatus() {
  if (!exists(path.join(PG_BIN, 'pg_ctl.exe'))) {
    console.log('• pg_ctl not extracted yet.')
    return
  }
  try {
    execSync(`"${pg('pg_ctl')}" status -D "${DATA_DIR}"`, { stdio: 'inherit' })
  } catch {
    /* pg_ctl exits 3 if not running, but already prints message */
  }
}

function cmdReset() {
  cmdStop()
  if (exists(DATA_DIR)) {
    console.log('• removing data dir ...')
    rmSync(DATA_DIR, { recursive: true, force: true })
    console.log('  ✓ done.')
  }
}

const action = process.argv[2]
switch (action) {
  case 'init':
    cmdInit()
    break
  case 'start':
    cmdStart()
    break
  case 'stop':
    cmdStop()
    break
  case 'status':
    cmdStatus()
    break
  case 'reset':
    cmdReset()
    break
  default:
    console.log('Usage: node scripts/pg-portable.mjs {init|start|stop|status|reset}')
    process.exit(1)
}
