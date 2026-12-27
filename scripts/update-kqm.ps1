# Memperbarui data KQM dari komputer pemilik, karena KQM menolak permintaan dari server GitHub.
# Hanya untuk salinan repo khusus: perubahan lokal di folder ini dibuang setiap kali berjalan.
$ErrorActionPreference = 'Continue'
Set-Location (Split-Path $PSScriptRoot -Parent)
$env:GIT_TERMINAL_PROMPT = '0'
$env:GCM_INTERACTIVE = 'never'

function Invoke-Step([string]$Name, [scriptblock]$Step) {
  Write-Output "== $Name"
  & $Step
  if ($LASTEXITCODE -ne 0) { Write-Output "GAGAL: $Name (kode $LASTEXITCODE)"; exit 1 }
}

Write-Output (Get-Date -Format 'yyyy-MM-dd HH:mm')
if ((git config --local genshin.sync) -ne 'true' -or -not (git config --local user.email)) {
  Write-Output 'GAGAL: folder ini bukan salinan khusus pembaruan. Lihat README.'
  exit 1
}
Invoke-Step 'Ambil versi terbaru' { git fetch --quiet origin main }
Invoke-Step 'Samakan dengan GitHub' { git checkout --quiet --force -B main origin/main }
Invoke-Step 'Pasang paket' { npm ci --no-audit --no-fund --prefer-offline }
Invoke-Step 'Ambil data KQM' { npm run --silent sync -- --source kqm }
git add src/data/generated
git diff --cached --quiet
if ($LASTEXITCODE -eq 0) { Write-Output 'Tidak ada data baru.'; exit 0 }
Invoke-Step 'Tes' { npm test }
Invoke-Step 'Periksa tipe' { npm run --silent typecheck }
Invoke-Step 'Simpan' { git commit --quiet -m 'data: pembaruan KQM' }
Invoke-Step 'Kirim' { git push --quiet origin main }
Write-Output 'Data baru terkirim.'
