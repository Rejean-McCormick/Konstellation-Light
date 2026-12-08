@echo off
setlocal
cd /d "%~dp0" || exit /b 1
"C:\Program Files\PowerShell\7\pwsh.exe" -NoProfile -Command "$ErrorActionPreference='Stop'; try { $repo=gh repo view --json nameWithOwner --jq '.nameWithOwner'; if($LASTEXITCODE -ne 0 -or $repo -ne 'Rejean-McCormick/Konstellation-Light'){throw 'Depot inattendu ou inaccessible'}; $branch='main'; $encoded=gh api ('repos/'+$repo+'/contents/public-ml6-source/scope.json?ref='+$branch) --jq '.content'; if($LASTEXITCODE -ne 0 -or -not $encoded){throw 'Scope public inaccessible'}; $bytes=[Convert]::FromBase64String(($encoded -join '')); $hash='sha256:'+ [Convert]::ToHexString([System.Security.Cryptography.SHA256]::HashData($bytes)).ToLowerInvariant(); Write-Host ('Depot : '+$repo); Write-Host ('Branche : '+$branch); Write-Host ('Scope : '+$hash); gh workflow run konstellation-light-127-ml6-wikidata.yml --repo $repo --ref $branch -f confirmation=PUBLIER_127_ML6_WIKIDATA -f scope_sha256=$hash; if($LASTEXITCODE -ne 0){throw 'Workflow refuse'}; Write-Host 'Workflow declenche. La publication reste
set "RC=%ERRORLEVEL%"
if not "%RC%"=="0" goto failed
start "" "https://github.com/Rejean-McCormick/Konstellation-Light/actions/workflows/konstellation-light-127-ml6-wikidata.yml"
goto finish
:failed
echo Echec du declenchement. Aucun nouveau lancement automatique.
:finish
pause
exit /b %RC%