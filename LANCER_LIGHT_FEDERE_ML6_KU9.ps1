#requires -Version 7.0
[CmdletBinding()]
param(
    [string]$Ku9Report,
    [string]$ReportSha256 = 'b6cd4764955c775329cf4573cc1d0ed142a0d831680318cd8df35e1b91b711c6',
    [string]$NativeRun,
    [switch]$RefreshFederation,
    [ValidateSet('ML6','KU9')][string]$Mode = 'ML6',
    [switch]$ResolveOnly,
    [switch]$NoServe,
    [ValidateRange(1024,65535)][int]$Port = 4182,
    [string]$BootstrapDigest = 'sha256:f79382a7cba1df3c10bbfaa715ea1be228afdc68672f6ef08a803430e3a2542b'
)
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $false
if (!$Ku9Report) {
    $Name = 'KOA-KU9-RAPPORT-20261211-195702-c0b9954f.zip'
    $Direct = Join-Path "$HOME\Downloads" $Name
    if (Test-Path -LiteralPath $Direct -PathType Leaf) {
        $Ku9Report = $Direct
    } else {
        $Copies = @(Get-ChildItem -LiteralPath "$HOME\Downloads" -File -Filter 'KOA-KU9-RAPPORT-20261211-195702-c0b9954f*.zip' -ErrorAction SilentlyContinue)
        $Found = @(
            $Copies
            foreach ($Dir in @("$env:LOCALAPPDATA\Kristal", "$env:LOCALAPPDATA\Konstellation-Light")) {
                if (Test-Path -LiteralPath $Dir -PathType Container) {
                    Get-ChildItem -LiteralPath $Dir -File -Filter $Name -Recurse -ErrorAction SilentlyContinue
                }
            }
        )
        if ($Found.Count -eq 1) { $Ku9Report = $Found[0].FullName }
        else { $Ku9Report = Read-Host 'Chemin exact du ZIP du rapport final KU9' }
    }
}
if (!(Test-Path -LiteralPath $Ku9Report -PathType Leaf)) {
    throw 'Rapport final KU9 absent. Indiquer -Ku9Report avec le chemin exact.'
}
$Ku9Report = (Resolve-Path -LiteralPath $Ku9Report).Path
$Common = @((Join-Path $PSScriptRoot 'scripts\federated-ku9.py'), '--report', $Ku9Report, '--report-sha256', $ReportSha256)

# Resolve pins first, before any costly capture. Do not guess a generation.
& py -3 @Common --resolve-only
if ($LASTEXITCODE -ne 0) {
    throw 'Pins KU9 non resolus. Fournir le rapport exact et le lanceur KOA-PRIVE.ps1.'
}
if ($ResolveOnly) { return }

$Root = Join-Path $env:LOCALAPPDATA 'Kristal\konstellation-light-federation'
if ($RefreshFederation) {
    if ($NativeRun) { throw 'Choisir NativeRun OU RefreshFederation.' }
    $NativeRun = Join-Path $Root ('run-' + (Get-Date -Format 'yyyyMMdd-HHmmss') + '-' + [guid]::NewGuid().ToString('N').Substring(0,8))
    & py -3 (Join-Path $PSScriptRoot 'scripts\federated-light.py') --confirm-digest $BootstrapDigest --out $NativeRun --verify-remote
    if ($LASTEXITCODE -ne 0) { throw 'Capture federée refusee.' }
}
if (!$NativeRun) { throw 'Fournir la generation native exacte ou utiliser -RefreshFederation.' }
$NativeRun = (Resolve-Path -LiteralPath $NativeRun).Path
$Out = Join-Path $Root ('ml6-federated-' + (Get-Date -Format 'yyyyMMdd-HHmmss') + '-' + [guid]::NewGuid().ToString('N').Substring(0,8))
$Command = $Common + @('--native-run',$NativeRun,'--out',$Out)
if ($Mode -eq 'KU9' -and !$NoServe) { $Command += '--launch-ku9' }

& py -3 @Command
if ($LASTEXITCODE -ne 0) { throw 'Raccordement interrompu. Aucun pin historique modifie.' }

Write-Host "Generation federée ML6 : $Out"
if (!$NoServe -and $Mode -eq 'ML6') {
    Write-Host "Ouvre http://127.0.0.1:$Port/ (Ctrl+C pour arreter)"
    & node (Join-Path $PSScriptRoot 'scripts\serve-federated-light.mjs') $Out $Port
    if ($LASTEXITCODE -ne 0) { throw 'Serveur interrompu.' }
}
