param(
    [string]$Message = ''
)

$ErrorActionPreference = 'Stop'

Write-Host 'Building production assets...'
npm run build

Write-Host 'Staging source and compiled assets...'
git add -A
git add -f public/build

git diff --cached --quiet
if ($LASTEXITCODE -eq 0) {
    Write-Host 'No changes to deploy.'
    exit 0
}

if ([string]::IsNullOrWhiteSpace($Message)) {
    $Message = Read-Host 'Commit message'
}

if ([string]::IsNullOrWhiteSpace($Message)) {
    throw 'A commit message is required.'
}

git commit -m $Message
git push origin main

Write-Host 'Pushed to main. Hostinger will deploy the configured branch automatically.'
