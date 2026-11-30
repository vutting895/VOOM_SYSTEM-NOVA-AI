param(
    [Parameter(Mandatory = $true)]
    [string] $TenantId
)

$ErrorActionPreference = 'Stop'

if ([string]::IsNullOrWhiteSpace($env:SystemDrive)) {
    throw 'SystemDrive is unavailable; run this from the intended Windows user session.'
}

$bridgeHome = Join-Path $env:SystemDrive 'VOOM-Bridge'
$secretRoot = Join-Path $bridgeHome 'secrets\staging'
New-Item -ItemType Directory -Path $secretRoot -Force | Out-Null

$tenantPath = Join-Path $secretRoot 'mt5-tenant-id.txt'
if (Test-Path -LiteralPath $tenantPath) {
    throw 'Staging tenant credentials already exist. Do not overwrite them automatically.'
}

$tenantId = $TenantId.Trim()
if ($tenantId.Length -lt 8 -or $tenantId.Length -gt 100) {
    throw 'TenantId must match the existing bridge_route_id assigned in the staging broker_connections record.'
}
foreach ($character in $tenantId.ToCharArray()) {
    if (-not ([char]::IsLetterOrDigit($character) -or $character -eq '_' -or $character -eq '-')) {
        throw 'TenantId contains a character that is not allowed in a bridge route ID.'
    }
}
$tokenPath = Join-Path $secretRoot ('mt5-bridge-' + $tenantId + '.token')
if (Test-Path -LiteralPath $tokenPath) {
    throw 'The generated staging token path already exists. Retry after inspecting the staging secrets directory.'
}

$identity = [System.Security.Principal.WindowsIdentity]::GetCurrent().Name
& icacls.exe $secretRoot /inheritance:r /grant:r "${identity}:(OI)(CI)F" "SYSTEM:(OI)(CI)F" | Out-Null
if ($LASTEXITCODE -ne 0) {
    throw 'Could not restrict access to the staging secrets directory.'
}

$bytes = New-Object byte[] 48
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
try {
    $rng.GetBytes($bytes)
}
finally {
    $rng.Dispose()
}
$token = [Convert]::ToBase64String($bytes).TrimEnd('=').Replace('+', '-').Replace('/', '_')

$utf8 = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText($tenantPath, $tenantId, $utf8)
[System.IO.File]::WriteAllText($tokenPath, $token, $utf8)

& icacls.exe $tenantPath /inheritance:r /grant:r "${identity}:F" "SYSTEM:F" | Out-Null
if ($LASTEXITCODE -ne 0) {
    Remove-Item -LiteralPath $tenantPath, $tokenPath -Force -ErrorAction SilentlyContinue
    throw 'Could not restrict access to the staging tenant ID file.'
}
& icacls.exe $tokenPath /inheritance:r /grant:r "${identity}:F" "SYSTEM:F" | Out-Null
if ($LASTEXITCODE -ne 0) {
    Remove-Item -LiteralPath $tenantPath, $tokenPath -Force -ErrorAction SilentlyContinue
    throw 'Could not restrict access to the staging token file.'
}

$token = $null
$bytes = $null
Write-Host "Staging tenant credentials created under $secretRoot."
Write-Host "Staging tenant ID: $tenantId"
Write-Host 'The bearer token was written to the protected token file and was not displayed.'
) {
    throw 'TenantId must match the existing bridge_route_id assigned in the staging broker_connections record.'
}
$tokenPath = Join-Path $secretRoot ('mt5-bridge-' + $tenantId + '.token')
if (Test-Path -LiteralPath $tokenPath) {
    throw 'The generated staging token path already exists. Retry after inspecting the staging secrets directory.'
}

$identity = [System.Security.Principal.WindowsIdentity]::GetCurrent().Name
& icacls.exe $secretRoot /inheritance:r /grant:r "${identity}:(OI)(CI)F" "SYSTEM:(OI)(CI)F" | Out-Null
if ($LASTEXITCODE -ne 0) {
    throw 'Could not restrict access to the staging secrets directory.'
}

$bytes = New-Object byte[] 48
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
try {
    $rng.GetBytes($bytes)
}
finally {
    $rng.Dispose()
}
$token = [Convert]::ToBase64String($bytes).TrimEnd('=').Replace('+', '-').Replace('/', '_')

$utf8 = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText($tenantPath, $tenantId, $utf8)
[System.IO.File]::WriteAllText($tokenPath, $token, $utf8)

& icacls.exe $tenantPath /inheritance:r /grant:r "${identity}:F" "SYSTEM:F" | Out-Null
if ($LASTEXITCODE -ne 0) {
    Remove-Item -LiteralPath $tenantPath, $tokenPath -Force -ErrorAction SilentlyContinue
    throw 'Could not restrict access to the staging tenant ID file.'
}
& icacls.exe $tokenPath /inheritance:r /grant:r "${identity}:F" "SYSTEM:F" | Out-Null
if ($LASTEXITCODE -ne 0) {
    Remove-Item -LiteralPath $tenantPath, $tokenPath -Force -ErrorAction SilentlyContinue
    throw 'Could not restrict access to the staging token file.'
}

$token = $null
$bytes = $null
Write-Host "Staging tenant credentials created under $secretRoot."
Write-Host "Staging tenant ID: $tenantId"
Write-Host 'The bearer token was written to the protected token file and was not displayed.'
