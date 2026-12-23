[CmdletBinding()]
param(
    [string]$Manager = 'C:\mycode\Kristal\Kristal-Manager',
    [string]$Light = 'C:\mycode\Konstellation\Konstellation-Light',
    [string]$Clones = 'C:\mycode\Kristal\Kristal-GitHub',
    [string]$DiKRoot = 'C:\mycode\diK\diK',
    [string]$R9Run = (Join-Path $env:LOCALAPPDATA 'Konstellation-Light\finish-r9\run-20261222-085330-d6d6bb40'),
    [string]$V5Db = (Join-Path $env:LOCALAPPDATA 'Kristal\diK\v5243\DIK_V5243_20261128_184905_28a68496\dictionary.sqlite'),
    [string]$V6Collection = 'W:\diK\wikidata-base-v6-alpha7\sha1-c5bfd59f16c6cdf906ead1190d99729108e961be',
    [string]$R7Db = (Join-Path $env:LOCALAPPDATA 'Kristal\diK\federation-r7\r7-3ea0461a6b02f98e1f05b449\dictionary.sqlite'),
    [string]$LocalsRoot = 'C:\mycode\Kristal\locals',
    [string]$Kristalizer = 'C:\mycode\Kristal\Kristalizer',
    [string]$Compact = 'D:\EncyKlopedia\30_working\wikidata\wikidata.compact.sqlite',
    [string]$PythonExe = (Join-Path $env:LOCALAPPDATA 'Programs\Python\Launcher\py.exe'),
    [ValidateRange(0,65535)][int]$Port = 0,
    [switch]$Install,
    [switch]$ProposeMissing,
    [ValidateRange(10,3600)][int]$ProposalTimeout = 120,
    [switch]$NoServe
)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
foreach($Path in @($Manager,$Light,$Clones,$DiKRoot,$R9Run,$PythonExe)){
    if(!(Test-Path -LiteralPath $Path)){throw "Path not found: $Path"}
}
$Node = (Get-Command node.exe -CommandType Application -ErrorAction Stop | Select-Object -First 1).Source
$PyArgs = @()
if([IO.Path]::GetFileName($PythonExe) -ieq 'py.exe'){$PyArgs += '-3'}
$PyArgs += '-B'
& $PythonExe @PyArgs --version
if($LASTEXITCODE -ne 0){throw 'Python indisponible'}
& $Node --version
if($LASTEXITCODE -ne 0){throw 'Node indisponible'}
$ArgsList = @('--manager',$Manager,'--light',$Light,'--clones',$Clones,'--dik',$DiKRoot,'--r9',$R9Run,'--node',$Node)
if($LocalsRoot -and (Test-Path -LiteralPath $LocalsRoot -PathType Container)){$ArgsList += @('--locals-root',$LocalsRoot)}
$Sources = 0
if($V5Db -and (Test-Path -LiteralPath $V5Db -PathType Leaf)){
    $ArgsList += @('--v5',$V5Db);$Sources++
} else {Write-Warning 'V5 generation non disponible. Utiliser -V5Db pour selection explicite.'}
if($V6Collection -and (Test-Path -LiteralPath (Join-Path $V6Collection 'manifest.json') -PathType Leaf)){
    $ArgsList += @('--v6',$V6Collection);$Sources++
    if($R7Db -and (Test-Path -LiteralPath $R7Db -PathType Leaf)){
        $ArgsList += @('--r7',$R7Db)
    } else {Write-Warning 'R7 non ouvert; les observations R7 de R9 restent conservees.'}
} else {Write-Warning 'V6 alpha7 non disponible; fournir -V6Collection si deplacee. Aucun import.'}
if($Sources -eq 0){throw 'Aucune generation diK locale. Aucun rebuild effectue.'}
if($ProposeMissing){
    foreach($Path in @((Join-Path $Kristalizer 'kristalizer.py'),$Compact)){
        if(!(Test-Path -LiteralPath $Path -PathType Leaf)){throw "Proposals input missing: $Path"}
    }
    $ArgsList += @('--propose-missing','--kristalizer',$Kristalizer,'--compact',$Compact,'--proposal-timeout',[string]$ProposalTimeout)
}
$Run = Join-Path $env:LOCALAPPDATA ('Konstellation-Light\final-ml6\run-'+(Get-Date -Format yyyyMMdd-HHmmss)+'-'+[guid]::NewGuid().ToString('N').Substring(0,8))
Write-Host "FINAL R3 generation: $Run" -ForegroundColor Cyan
Write-Host 'Read-only Git; no translation, no admission, no index rebuild, no publication.'
& $PythonExe @PyArgs (Join-Path $PSScriptRoot 'test_final.py') $Manager $Node $DiKRoot
if($LASTEXITCODE -ne 0){throw 'Fixture failed. No installation.'}
$ContractArgs = @($DiKRoot)
$OwnerStage = $null
$OwnerReceipt = $null
if($ProposeMissing){
    $OwnerStage = $Run + '-OWNER-PATCH'
    & $PythonExe @PyArgs (Join-Path $PSScriptRoot 'prepare_owner.py') --root $Kristalizer --out $OwnerStage
    if($LASTEXITCODE -ne 0){throw 'Kristalizer API preparation refused. No installation.'}
    $OwnerCore = Join-Path $OwnerStage 'core.py'
    $OwnerReceipt = Get-Content -LiteralPath (Join-Path $OwnerStage 'OWNER-PATCH.json') -Raw | ConvertFrom-Json -AsHashtable
    $ContractArgs += @($Kristalizer,$OwnerCore)
    $ArgsList += @('--owner-core',$OwnerCore)
}
& $PythonExe @PyArgs (Join-Path $PSScriptRoot 'test_registered.py') @ContractArgs
if($LASTEXITCODE -ne 0){throw 'Registered-v11 fixture failed. No installation.'}
# Do not use a global error preference for native stderr pipelines.
& $PythonExe @PyArgs (Join-Path $PSScriptRoot 'final_batch.py') @ArgsList --out $Run
if($LASTEXITCODE -ne 0){throw "Final build stopped. Original R9 unchanged. $Run"}
& $PythonExe @PyArgs (Join-Path $PSScriptRoot 'test_http.py') $Run
if($LASTEXITCODE -ne 0){throw "HTTP test stopped. Original R9 unchanged. $Run"}
$Report = Join-Path $Run 'REPORTS-A-PARTAGER\SUMMARY.json'
Get-Content -LiteralPath $Report -Raw
if($Install){
    # Upgrade only an exact previous R1 or R2 file (or identical R3 file).
    $DestRoot = Join-Path $Light 'scripts\final-ml6'
    $OldHashes = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'R1-FILE-HASHES.json') -Raw | ConvertFrom-Json -AsHashtable
    $R2Hashes = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'R2-FILE-HASHES.json') -Raw | ConvertFrom-Json -AsHashtable
    $Mapping = @()
    foreach($Name in @('INSTALLER-FINAL.ps1','final_batch.py','reader-hook.js','validate-candidate.mjs','serve.py','test_final.py','test_http.py','README.md','LIGHT-FINAL-ML6.md','MANAGER-FINAL-ML6.md','DIK-FINAL-ML6.md','SOURCES-REVIEWED.md','proposal_worker.py','test_registered.py','R1-FILE-HASHES.json','R2-FILE-HASHES.json','prepare_owner.py','KRISTALIZER-FINAL-ML6.md')){
        $Mapping += [pscustomobject]@{Source=(Join-Path $PSScriptRoot $Name);Dest=(Join-Path $DestRoot $Name);Name=$Name}
    }
    $Mapping += [pscustomobject]@{Source=(Join-Path $PSScriptRoot 'LIGHT-FINAL-ML6.md');Dest=(Join-Path $Light 'docs\LIGHT_FINAL_ML6_20261222.md');Name='LIGHT-FINAL-ML6.md'}
    $Mapping += [pscustomobject]@{Source=(Join-Path $PSScriptRoot 'MANAGER-FINAL-ML6.md');Dest=(Join-Path $Manager 'docs\MANAGER_FINAL_LIGHT_ML6_20261222.md');Name='MANAGER-FINAL-ML6.md'}
    $Mapping += [pscustomobject]@{Source=(Join-Path $PSScriptRoot 'DIK-FINAL-ML6.md');Dest=(Join-Path $DiKRoot 'docs\DIK_FINAL_LIGHT_ML6_20261222.md');Name='DIK-FINAL-ML6.md'}
    if($ProposeMissing){
        $OwnerDest = Join-Path $Kristalizer 'kristalizer\core.py'
        if((Get-FileHash -LiteralPath $OwnerDest).Hash.ToLowerInvariant() -ne $OwnerReceipt.before){throw 'Kristalizer source changed since preparation.'}
        if((Get-FileHash -LiteralPath $OwnerCore).Hash.ToLowerInvariant() -ne $OwnerReceipt.after){throw 'Prepared Kristalizer source digest changed.'}
        $Mapping += [pscustomobject]@{Source=$OwnerCore;Dest=$OwnerDest;Name='OWNER-CORE'}
        $R2Hashes['OWNER-CORE'] = $OwnerReceipt.before
        $Mapping += [pscustomobject]@{Source=(Join-Path $PSScriptRoot 'KRISTALIZER-FINAL-ML6.md');Dest=(Join-Path $Kristalizer 'docs\KRISTALIZER_LIGHT_REGISTERED_V11_20261222.md');Name='KRISTALIZER-FINAL-ML6.md'}
    }
    $Changes = @()
    foreach($M in $Mapping){
        if(!(Test-Path -LiteralPath $M.Source -PathType Leaf)){throw "Missing package file: $($M.Source)"}
        $NewHash = (Get-FileHash -LiteralPath $M.Source).Hash.ToLowerInvariant()
        $Existing = $null
        if(Test-Path -LiteralPath $M.Dest){
            if(!(Test-Path -LiteralPath $M.Dest -PathType Leaf)){throw "Not a file: $($M.Dest)"}
            $Existing = (Get-FileHash -LiteralPath $M.Dest).Hash.ToLowerInvariant()
            if($Existing -eq $NewHash){continue}
            if(!($OldHashes.Contains($M.Name) -and $Existing -eq $OldHashes[$M.Name]) -and !($R2Hashes.Contains($M.Name) -and $Existing -eq $R2Hashes[$M.Name])){
                throw "Divergent local file, not overwritten: $($M.Dest)"
            }
        }
        $Changes += [pscustomobject]@{Source=$M.Source;Dest=$M.Dest;Before=$Existing;After=$NewHash;Backup=$null}
    }
    $Backup = Join-Path $Run 'INSTALL-BACKUP-R2'
    [IO.Directory]::CreateDirectory($Backup) | Out-Null
    $Done = [Collections.Generic.List[object]]::new()
    try{
        foreach($C in $Changes){
            if($null -ne $C.Before){
                if((Get-FileHash -LiteralPath $C.Dest).Hash.ToLowerInvariant() -ne $C.Before){throw "File changed during preparation: $($C.Dest)"}
                $C.Backup = Join-Path $Backup ([guid]::NewGuid().ToString('N')+'-'+[IO.Path]::GetFileName($C.Dest))
                [IO.File]::Copy($C.Dest,$C.Backup,$false)
            } elseif(Test-Path -LiteralPath $C.Dest){throw "Destination appeared: $($C.Dest)"}
            [IO.Directory]::CreateDirectory((Split-Path -Parent $C.Dest)) | Out-Null
            $Tmp = $C.Dest+'.install-'+[guid]::NewGuid().ToString('N')
            try {
                [IO.File]::Copy($C.Source,$Tmp,$false)
                if((Get-FileHash -LiteralPath $Tmp).Hash.ToLowerInvariant() -ne $C.After){throw 'Copy digest mismatch'}
                [IO.File]::Move($Tmp,$C.Dest,($null -ne $C.Before))
                $Done.Add($C)
            } finally {
                if(Test-Path -LiteralPath $Tmp){Remove-Item -LiteralPath $Tmp -Force}
            }
        }
        $Changes | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath (Join-Path $Backup 'CHANGES.json') -Encoding utf8
    } catch {
        foreach($C in $Done){
            if((Get-FileHash -LiteralPath $C.Dest).Hash.ToLowerInvariant() -ne $C.After){
                Write-Warning "File changed after replacement; original retained in backup: $($C.Dest)"
                continue
            }
            if($C.Backup){[IO.File]::Copy($C.Backup,$C.Dest,$true)}
            else{Remove-Item -LiteralPath $C.Dest -Force}
        }
        throw
    }
    Write-Host "Installed R3, exact prior backups retained: $($Changes.Count) changed/added files; no commit."
    Write-Host "Backups: $Backup"
}
$Zip = Join-Path $HOME ('Downloads\Konstellation-Light-FINAL-REPORTS-'+(Split-Path $Run -Leaf)+'.zip')
Compress-Archive -LiteralPath (Join-Path $Run 'REPORTS-A-PARTAGER') -DestinationPath $Zip
Write-Host "PARTAGEABLE: $Zip"
Write-Host "SHA256: $((Get-FileHash -LiteralPath $Zip).Hash)"
Write-Host 'Private candidate only; remaining gaps and native contract refusals are NOT automatically approved.'
if(!$NoServe){
    & $PythonExe @PyArgs (Join-Path $PSScriptRoot 'serve.py') $Run $Port
    if($LASTEXITCODE -ne 0){throw 'Preview stopped; candidate retained.'}
}
