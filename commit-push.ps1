# Script para hacer commit y push sin git en PATH
# Ejecutar en PowerShell desde la carpeta del proyecto

param(
    [string]$Message = "fix: Update all warns commands to use global.warnsDatabase properly"
)

# Buscar git en Program Files
$gitPaths = @(
    "C:\Program Files\Git\cmd\git.exe",
    "C:\Program Files (x86)\Git\cmd\git.exe",
    "$env:LOCALAPPDATA\Programs\Git\cmd\git.exe"
)

$gitPath = $null
foreach ($path in $gitPaths) {
    if (Test-Path $path) {
        $gitPath = $path
        break
    }
}

if (-not $gitPath) {
    Write-Host "ERROR: Git not found in expected paths"
    Write-Host "Paths searched:"
    $gitPaths | ForEach-Object { Write-Host "   $_" }
    exit 1
}

Write-Host "OK: Git found at: $gitPath"
Write-Host ""

# Hacer commit y push
Write-Host "Adding files..."
& $gitPath add .

Write-Host ""
Write-Host "Committing with message: '$Message'"
& $gitPath commit -m $Message

Write-Host ""
Write-Host "Pushing to origin..."
& $gitPath push origin main

Write-Host ""
Write-Host "OK: Done! Railway will redeploy in 2-3 minutes"
