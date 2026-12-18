#requires -Version 7.0
[CmdletBinding()]
param(
    [string]$ManagerRoot = 'C:\mycode\Kristal\Kristal-Manager',
    [string]$BootstrapRoot = 'C:\mycode\Kristal\Kristal-GitHub-Bootstrap',
    [string]$BootstrapPlan = (Join-Path $env:LOCALAPPDATA 'Kristal\github-federation\bootstrap-host-plan.json'),
    [string]$Digest = 'sha256:f79382a7cba1df3c10bbfaa715ea1be228afdc68672f6ef08a803430e3a2542b',
    [ValidateRange(1024,65535)][int]$Port = 4181,
    [switch]$VerifyRemote,
    [switch]$NoServe,
    [string]$ExistingRun
)
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $false
if (!(Get-Command node -ErrorAction SilentlyContinue)) { throw 'Node.js 22+ requis.' }
$Major = & node -p 'Number(process.versions.node.split(".")[0])'
if ($LASTEXITCODE -ne 0 -or [int]$Major -lt 22) { throw 'Node.js 22+ requis.' }
if ($ExistingRun) {
    if ($VerifyRemote) { throw 'VerifyRemote exige une nouvelle capture.' }
    $Run = (Resolve-Path -LiteralPath $ExistingRun).Path
} else {
    $Run = Join-Path "$env:LOCALAPPDATA\Kristal\konstellation-light-federation" (
        'run-' + (Get-Date -Format 'yyyyMMdd-HHmmss') + '-' + [guid]::NewGuid().ToString('N').Substring(0,8)
    )
    $PythonArgs = @(
        (Join-Path $PSScriptRoot 'scripts\federated-light.py'),
        '--manager-root', $ManagerRoot,
        '--bootstrap-root', $BootstrapRoot,
        '--bootstrap-plan', $BootstrapPlan,
        '--confirm-digest', $Digest,
        '--out', $Run
    )
    if ($VerifyRemote) { $PythonArgs += '--verify-remote' }
    & py -3 @PythonArgs
    if ($LASTEXITCODE -ne 0) { throw 'Generation refusee. Aucun push ni changement de source.' }
}
Write-Host "Generation privee : $Run"
if (!$NoServe) {
    Write-Host "Ouvre http://127.0.0.1:$Port/ dans ton navigateur. Ctrl+C pour arreter."
    & node (Join-Path $PSScriptRoot 'scripts\serve-federated-light.mjs') $Run $Port
    if ($LASTEXITCODE -ne 0) { throw 'Serveur prive interrompu ou port indisponible.' }
}
