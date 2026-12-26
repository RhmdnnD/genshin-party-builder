/** Mengambil data terbaru bila bisa, lalu membangun dan membuka web. Pakai: npm start */
import { execSync, spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { build, preview } from 'vite'

const PORT = 4173
const lock = () => readFileSync('package-lock.json', 'utf8')

const before = lock()
const pull = spawnSync('git', ['pull', '--ff-only'], {
  stdio: 'ignore', timeout: 30_000, env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
})
if (pull.status !== 0) console.log('Tidak bisa mengambil data terbaru, memakai data terakhir.')
else if (lock() !== before) execSync('npm install --no-audit --no-fund', { stdio: 'inherit' })

await build({ logLevel: 'warn' })
try {
  const server = await preview({ preview: { open: !process.env.NO_OPEN } })
  server.printUrls()
  console.log('Tekan Ctrl+C untuk berhenti.')
} catch (error) {
  if (!String(error).includes('already in use')) throw error
  console.log(`Port ${PORT} sudah dipakai. Jika web ini sudah berjalan, buka http://localhost:${PORT}/`)
  process.exitCode = 1
}
