param(
    [switch] $ConfirmSingleTenantRoute
)

$ErrorActionPreference = 'Stop'

if (-not $ConfirmSingleTenantRoute) {
    throw 'This operation replaces the STAGING tenant route map. Confirm there is exactly one staging tenant, then rerun with -ConfirmSingleTenantRoute.'
}
if ([string]::IsNullOrWhiteSpace($env:LOCALAPPDATA)) {
    throw 'LOCALAPPDATA is unavailable; run this from the intended Windows user session.'
}

$bridgeHome = Join-Path $env:SystemDrive 'VOOM-Bridge'
$secretRoot = Join-Path $bridgeHome 'secrets\staging'
$tenantPath = Join-Path $secretRoot 'mt5-tenant-id.txt'
if (-not (Test-Path -LiteralPath $tenantPath)) {
    throw 'Private staging tenant ID file is missing.'
}
$tenantId = [System.IO.File]::ReadAllText($tenantPath).Trim()
if ($tenantId -notmatch '^[A-Za-z0-9_-]{8,100}$') {
    throw 'Private staging tenant ID is invalid.'
}

$tokenPath = Join-Path $secretRoot ('mt5-bridge-' + $tenantId + '.token')
if (-not (Test-Path -LiteralPath $tokenPath)) {
    throw 'Private staging tenant-specific bridge token file is missing.'
}
$token = [System.IO.File]::ReadAllText($tokenPath).Trim()
if ($token.Length -lt 32) {
    throw 'Private staging tenant-specific bridge token is invalid.'
}

$routeMap = @{
    $tenantId = @{
        tenantId = $tenantId
        token = $token
    }
} | ConvertTo-Json -Depth 5 -Compress

$workerNames = @(
    'voom-mt5-bridge-relay-staging',
    'voom-mt5-readonly-proxy-staging'
)

$globalWrangler = Get-Command wrangler.cmd -ErrorAction SilentlyContinue
$wranglerCommand = if ($globalWrangler) { 'wrangler' } else { 'npx wrangler' }

foreach ($workerName in $workerNames) {
    $startInfo = New-Object System.Diagnostics.ProcessStartInfo
    $startInfo.FileName = $env:ComSpec
    $startInfo.Arguments = '/d /s /c "' + $wranglerCommand + ' secret put MT5_TENANT_ROUTES --name ' + $workerName + '"'
    $startInfo.WorkingDirectory = Split-Path -Parent $MyInvocation.MyCommand.Path
    $startInfo.UseShellExecute = $false
    $startInfo.RedirectStandardInput = $true
    $startInfo.RedirectStandardOutput = $true
    $startInfo.RedirectStandardError = $true
    $startInfo.CreateNoWindow = $true

    $process = New-Object System.Diagnostics.Process
    $process.StartInfo = $startInfo
    if (-not $process.Start()) {
        throw "Could not start Wrangler for staging Worker $workerName. Route contents were not printed."
    }

    $stdoutTask = $process.StandardOutput.ReadToEndAsync()
    $stderrTask = $process.StandardError.ReadToEndAsync()
    $process.StandardInput.WriteLine($routeMap)
    $process.StandardInput.Close()

    if (-not $process.WaitForExit(90000)) {
        try { $process.Kill() } catch {}
        throw "Wrangler timed out while provisioning staging Worker $workerName. Route contents were not printed."
    }

    $null = $stdoutTask.GetAwaiter().GetResult()
    $null = $stderrTask.GetAwaiter().GetResult()

    if ($process.ExitCode -ne 0) {
        throw "Wrangler failed for staging Worker $workerName with exit code $($process.ExitCode). Route data was not printed."
    }
}

$routeMap = $null
$token = $null
$tenantId = $null
Write-Host 'Staging tenant route secret submitted to the staging relay and proxy Workers. Secret values were not displayed.'
