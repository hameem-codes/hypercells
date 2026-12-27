# Hypercells — Safe Local Demo Startup (Windows PowerShell 5.1)
# Binds strictly to loopback (127.0.0.1). Does not modify system execution policy or install packages.

$ErrorActionPreference = 'Stop'
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$BackendDir = Join-Path $RepoRoot 'backend'
$VenvPython = Join-Path $BackendDir '.venv\Scripts\python.exe'
$PidFile = Join-Path $RepoRoot 'backend\data\.demo-pids.json'

if (-not (Test-Path $VenvPython)) {
    throw "Python 3.11 virtual environment not found at $VenvPython. Run: py -3.11 -m venv backend\.venv"
}

function Test-PortInUse([int]$Port) {
    $client = New-Object System.Net.Sockets.TcpClient
    try {
        $async = $client.BeginConnect('127.0.0.1', $Port, $null, $null)
        $connected = $async.AsyncWaitHandle.WaitOne(250, $false)
        if ($connected -and $client.Connected) {
            $client.EndConnect($async)
            return $true
        }
        return $false
    } catch {
        return $false
    } finally {
        $client.Close()
    }
}

if (Test-PortInUse 8000) {
    throw "Port 8000 is already in use. Stop the existing backend or run scripts\stop-demo.ps1 first."
}
if (Test-PortInUse 5173) {
    throw "Port 5173 is already in use. Stop the existing frontend or run scripts\stop-demo.ps1 first."
}

Write-Host "Starting Hypercells backend on http://127.0.0.1:8000 ..."
$backendProc = Start-Process -FilePath $VenvPython `
    -ArgumentList '-m', 'uvicorn', 'app.main:app', '--host', '127.0.0.1', '--port', '8000' `
    -WorkingDirectory $BackendDir -PassThru -WindowStyle Hidden

$ready = $false
for ($i = 0; $i -lt 40; $i++) {
    try {
        $res = Invoke-RestMethod -Uri 'http://127.0.0.1:8000/api/v1/ready' -TimeoutSec 2
        if ($res.status -eq 'ready') { $ready = $true; break }
    } catch {}
    Start-Sleep -Milliseconds 300
}
if (-not $ready) {
    if (-not $backendProc.HasExited) { Stop-Process -Id $backendProc.Id -Force }
    throw "Backend failed to become ready at http://127.0.0.1:8000/api/v1/ready"
}

Write-Host "Starting Hypercells frontend on http://127.0.0.1:5173 ..."
$frontendProc = Start-Process -FilePath 'npm.cmd' `
    -ArgumentList 'run', 'dev', '--', '--host', '127.0.0.1', '--port', '5173' `
    -WorkingDirectory $RepoRoot -PassThru -WindowStyle Hidden

$feReady = $false
for ($i = 0; $i -lt 40; $i++) {
    if (Test-PortInUse 5173) { $feReady = $true; break }
    Start-Sleep -Milliseconds 300
}
if (-not $feReady) {
    if (-not $frontendProc.HasExited) { Stop-Process -Id $frontendProc.Id -Force }
    if (-not $backendProc.HasExited) { Stop-Process -Id $backendProc.Id -Force }
    throw "Frontend failed to start on http://127.0.0.1:5173"
}

New-Item -ItemType Directory -Force -Path (Split-Path $PidFile) | Out-Null
@{ backend_pid = $backendProc.Id; frontend_pid = $frontendProc.Id } | ConvertTo-Json | Set-Content -Path $PidFile -Encoding UTF8

Write-Host ""
Write-Host "Hypercells Phase 1 prototype is running:" -ForegroundColor Green
Write-Host "  Frontend : http://127.0.0.1:5173"
Write-Host "  Backend  : http://127.0.0.1:8000/api/v1/health"
Write-Host "  API Docs : http://127.0.0.1:8000/docs"
Write-Host "  Demo login: demo@hypercells.app / demo1234 (local demo only)"
Write-Host ""
Write-Host "Run .\scripts\stop-demo.ps1 to stop both services safely."
