# Hypercells — Safe Local Demo Reset (Windows PowerShell 5.1)
# Development/demo mode ONLY. Verifies paths, checks running processes, backs up DB + WAL/SHM + storage,
# and NEVER touches backend/demo/ or source files.

param(
    [string]$DataDirPath = '',
    [switch]$Confirm
)

$ErrorActionPreference = 'Stop'
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$DefaultDataDir = Join-Path $RepoRoot 'backend\data'
$TargetDir = if ($DataDirPath) { $DataDirPath } else { $DefaultDataDir }

if (-not (Test-Path $TargetDir)) {
    Write-Host "Target data directory does not exist ($TargetDir). Nothing to reset."
    exit 0
}
$ResolvedTarget = (Resolve-Path $TargetDir).Path
$DemoRoot = (Resolve-Path (Join-Path $RepoRoot 'backend\demo')).Path

if ($env:APP_ENV -eq 'production') {
    throw "Refusing to reset demo data while APP_ENV=production."
}

# Reject resetting repo root, backend root, or demo sample dataset
if ($ResolvedTarget -eq $RepoRoot -or $ResolvedTarget -eq (Join-Path $RepoRoot 'backend') -or $ResolvedTarget.StartsWith($DemoRoot, [System.StringComparison]::OrdinalIgnoreCase)) {
    throw "Refusing to reset protected directory: $ResolvedTarget"
}

$PidFile = Join-Path $ResolvedTarget '.demo-pids.json'
if (Test-Path $PidFile) {
    throw "Demo server appears to be running ($PidFile exists). Run .\scripts\stop-demo.ps1 first."
}

# Also check independently for any active Hypercells uvicorn process pointing at this DB
$dbPathCheck = Join-Path $ResolvedTarget 'hypercells.db'
if ($ResolvedTarget -eq $DefaultDataDir) {
    $activeUvicorn = Get-CimInstance Win32_Process -ErrorAction SilentlyContinue | Where-Object {
        $_.CommandLine -match 'uvicorn' -and $_.CommandLine -match 'app\.main'
    }
    if ($activeUvicorn) {
        throw "Active Hypercells backend uvicorn process detected (PID $($activeUvicorn[0].ProcessId)). Stop it before resetting."
    }
}

Write-Host "Paths affected by reset (strictly inside $ResolvedTarget):"
Write-Host "  - $dbPathCheck (+ -wal / -shm / -journal if present)"
Write-Host "  - $(Join-Path $ResolvedTarget 'uploads')"
Write-Host "  - $(Join-Path $ResolvedTarget 'exports')"
Write-Host "Protected (NEVER touched): $DemoRoot and all source code."

if (-not $Confirm) {
    $answer = Read-Host "Type RESET to back up and reset this local demo workspace"
    if ($answer -cne 'RESET') {
        Write-Host "Reset cancelled."
        exit 0
    }
}

$Timestamp = Get-Date -Format 'yyyyMMdd_HHmmss'
$BackupDir = Join-Path $ResolvedTarget ("backup_" + $Timestamp)
New-Item -ItemType Directory -Force -Path $BackupDir | Out-Null

foreach ($item in @('hypercells.db', 'hypercells.db-wal', 'hypercells.db-shm', 'hypercells.db-journal', 'uploads', 'exports')) {
    $src = Join-Path $ResolvedTarget $item
    if (Test-Path $src) {
        Move-Item -Path $src -Destination (Join-Path $BackupDir $item)
    }
}

Write-Host "Backed up previous runtime data to: $BackupDir"
Write-Host "Local demo workspace reset complete."
