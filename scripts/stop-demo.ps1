# Hypercells — Safe Local Demo Shutdown (Windows PowerShell 5.1)
# Verifies process name/command-line identity before stopping recorded PIDs.

$ErrorActionPreference = 'Stop'
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$PidFile = Join-Path $RepoRoot 'backend\data\.demo-pids.json'

if (-not (Test-Path $PidFile)) {
    Write-Host "No active demo PID file found ($PidFile). Nothing to stop."
    exit 0
}

$pids = Get-Content $PidFile -Raw | ConvertFrom-Json

function Stop-VerifiedDemoProcess([string]$Label, $ProcId, [string]$ExpectedMatch) {
    if (-not $ProcId) { return }
    $proc = Get-Process -Id $ProcId -ErrorAction SilentlyContinue
    if (-not $proc) {
        Write-Host "$Label process (PID $ProcId) already stopped (stale PID entry)."
        return
    }
    $cim = Get-CimInstance Win32_Process -Filter "ProcessId = $ProcId" -ErrorAction SilentlyContinue
    $cmd = if ($cim) { [string]$cim.CommandLine } else { '' }
    if ($cmd -and ($cmd -notmatch $ExpectedMatch)) {
        Write-Host "Skipping PID $ProcId ($Label): command line does not match expected demo signature ($cmd)." -ForegroundColor Yellow
        return
    }
    # Terminate child tree (npm.cmd spawns node/vite child process)
    & taskkill.exe /PID $ProcId /T /F 2>$null | Out-Null
    Write-Host "Stopped verified $Label process tree (PID $ProcId)."
}

Stop-VerifiedDemoProcess 'backend' $pids.backend_pid 'uvicorn|app\.main'
Stop-VerifiedDemoProcess 'frontend' $pids.frontend_pid 'vite|npm'

Remove-Item -Path $PidFile -Force -ErrorAction SilentlyContinue
Write-Host "Demo shutdown complete. All databases, uploads, and exports were preserved."
