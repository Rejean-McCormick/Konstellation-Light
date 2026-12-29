#requires -Version 7.0
[CmdletBinding()]
param(
  [string]$ManagerRoot = 'C:\mycode\Kristal\Kristal-Manager',
  [string]$FrameworkRoot = 'C:\mycode\Kristal\Kristal-Framework',
  [string]$CloneRoot = 'C:\mycode\Kristal\Kristal-GitHub',
  [string]$Registry,
  [ValidateSet('local-private','public-candidate')][string]$Audience = 'local-private',
  [ValidateRange(1024,65535)][int]$Port = 4181,
  [switch]$NoServe
)
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $false
if (!(Get-Command node -ErrorAction SilentlyContinue)) { throw 'Node.js 22+ requis.' }
$Major = & node -p 'Number(process.versions.node.split(".")[0])'
if ($LASTEXITCODE -ne 0 -or [int]$Major -lt 22) { throw 'Node.js 22+ requis.' }
if (!(Get-Command py -ErrorAction SilentlyContinue)) { throw 'Python 3 (py -3) requis.' }
$Run = Join-Path "$env:LOCALAPPDATA\Kristal\konstellation-light-federation-v2" (
  'run-' + (Get-Date -Format 'yyyyMMdd-HHmmss') + '-' + [guid]::NewGuid().ToString('N').Substring(0,8)
)
$Arguments = @((Join-Path $PSScriptRoot 'scripts\federation-v2\build_preview.py'), '--manager', $ManagerRoot,
  '--framework', $FrameworkRoot, '--clones', $CloneRoot, '--audience', $Audience, '--out', $Run)
if ($Registry) { $Arguments += @('--registry',$Registry) }
& py -3 -B @Arguments
if ($LASTEXITCODE -ne 0) { throw 'Generation Light V2 refusee. Aucun push ni changement de source.' }
Write-Host "Generation locale Light V2 : $Run"
if (!(Test-Path -LiteralPath (Join-Path $Run 'private-site') -PathType Container)) {
  Write-Host 'Catalogue public vide : aucun site a servir.'
  return
}
if (!$NoServe) {
  Write-Host "Ouvrir http://127.0.0.1:$Port/ (boucle locale). Ctrl+C pour arreter. Aucune publication."
  & node (Join-Path $PSScriptRoot 'scripts\serve-federated-light.mjs') $Run $Port
  if ($LASTEXITCODE -ne 0) { throw 'Serveur local interrompu ou port indisponible.' }
}
