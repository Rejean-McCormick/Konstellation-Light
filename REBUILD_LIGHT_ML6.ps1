#requires -Version 7.0
[CmdletBinding()]
param(
    [string]$Collection = 'C:\mycode\Kristal\kristal-public',
    [string]$KristalsRoot = 'C:\mycode\Kristal\locals',
    [string]$DiKRoot = 'C:\mycode\diK\diK',
    [string]$V5Db,
    [string]$V6Collection,
    [string]$R7Db,
    [string]$PythonExe = 'py',
    [string]$Slug,
    [ValidateRange(1,500)][int]$ExpectedCount = 127,
    [ValidateRange(1024,65535)][int]$Port = 4177,
    [string]$ReviewedHandoff,
    [string]$HandoffSha256,
    [switch]$NoServe
)
$ErrorActionPreference = 'Stop'
if (-not $env:LOCALAPPDATA) { throw 'LOCALAPPDATA absent.' }
foreach ($p in @($Collection,$DiKRoot)) { if (-not (Test-Path -LiteralPath $p -PathType Container)) { throw "Dossier absent : $p" } }
if (-not $V5Db -and -not $V6Collection) {
    $v5root = Join-Path $env:LOCALAPPDATA 'Kristal\diK\v5243'
    $found = @(if (Test-Path -LiteralPath $v5root) { Get-ChildItem -LiteralPath $v5root -Directory -Filter 'DIK_V5243_*' | ForEach-Object { $p = Join-Path $_.FullName 'dictionary.sqlite'; if (Test-Path -LiteralPath $p -PathType Leaf) { $p } } })
    if ($found.Count -ne 1) { throw 'Generation V5 non unique ou absente : fournir -V5Db (ou -V6Collection explicite).' }
    $V5Db = $found[0]
}
if ($V5Db -and -not (Test-Path -LiteralPath $V5Db -PathType Leaf)) { throw "Base V5 absente : $V5Db" }
if ($R7Db -and (-not $V6Collection -or -not (Test-Path -LiteralPath $R7Db -PathType Leaf))) { throw 'R7 exige une base R7 existante et une collection V6 explicite.' }
if ($V6Collection -and -not (Test-Path -LiteralPath $V6Collection -PathType Container)) { throw "Collection V6 absente : $V6Collection" }
if ($KristalsRoot -and -not (Test-Path -LiteralPath $KristalsRoot -PathType Container)) { throw "Racine Kristals absente : $KristalsRoot (adapter le chemin ou fournir -KristalsRoot '')" }
if ([bool]$ReviewedHandoff -ne [bool]$HandoffSha256) { throw 'Fournir ReviewedHandoff ET HandoffSha256.' }
$node = (Get-Command node -ErrorAction Stop).Source
$major = & $node -p 'Number(process.versions.node.split(".")[0])'
if ($LASTEXITCODE -ne 0 -or [int]$major -lt 22) { throw 'Node.js 22 ou plus recent requis.' }
$null = Get-Command $PythonExe -ErrorAction Stop
if (-not $NoServe) {
    $listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback,$Port)
    try { $listener.Start() } catch { throw "Port $Port occupe. Arreter le serveur precedent (Ctrl+C) ou utiliser -Port 4178." } finally { $listener.Stop() }
}
$out = Join-Path $env:LOCALAPPDATA ('Konstellation-Light\private-ml6\run-' + (Get-Date -Format 'yyyyMMdd-HHmmss') + '-' + [Guid]::NewGuid().ToString('N').Substring(0,8))
$argList = @((Join-Path $PSScriptRoot 'scripts\rebuild-light-ml6.mjs'),'--collection',$Collection,'--dik',$DiKRoot,'--out',$out,'--expected-count',"$ExpectedCount",'--python',$PythonExe)
if ($KristalsRoot) { $argList += @('--projects',$KristalsRoot) }
if ($V5Db) { $argList += @('--v5-db',$V5Db) }
if ($V6Collection) { $argList += @('--v6-collection',$V6Collection) }
if ($R7Db) { $argList += @('--r7-db',$R7Db) }
if ($Slug) { $argList += @('--slug',$Slug) }
if ($ReviewedHandoff) { $argList += @('--reviewed-handoff',$ReviewedHandoff,'--handoff-sha256',$HandoffSha256) }
Write-Host "Construction PRIVE locale : $out"
& $node @argList
if ($LASTEXITCODE -ne 0) { throw "Rebuild interrompu. Examiner $out (si cree). Aucun serveur demarre." }
$site = Join-Path $out 'private-site'
Write-Host "Rapport : $(Join-Path $out 'ML6-REPORT.json')"
if ($NoServe) { return }
$oldPort = $env:PORT
try {
    $env:PORT = "$Port"
    $url = "http://127.0.0.1:$Port/?ui=fi"
    if ($Slug) { $url += '&k=' + [Uri]::EscapeDataString($Slug) }
    Write-Host "Ouvrir : $url (Ctrl+C pour arreter le serveur)"
    & $node (Join-Path $PSScriptRoot 'scripts\serve-light.mjs') $site
    if ($LASTEXITCODE -ne 0) { throw 'Serveur local interrompu.' }
} finally { $env:PORT = $oldPort }
