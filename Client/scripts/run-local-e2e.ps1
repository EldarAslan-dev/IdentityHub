[CmdletBinding()]
param(
    [string]$SqlServer = 'Server=(localdb)\MSSQLLocalDB;Integrated Security=true;TrustServerCertificate=true',
    [string]$ScreenshotsDirectory,
    [string[]]$Spec,
    [switch]$UsePreview
)

$ErrorActionPreference = 'Stop'
$clientRoot = Split-Path -Parent $PSScriptRoot
$repository = Split-Path -Parent $clientRoot
$apiRoot = Join-Path $repository 'Api'
$temporary = Join-Path ([IO.Path]::GetTempPath()) ('identityhub-tls-' + [Guid]::NewGuid().ToString('N'))
$certificate = Join-Path $temporary 'localhost.pem'
$privateKey = Join-Path $temporary 'localhost.key'
$server = $null

function New-TestSecret {
    $buffer = New-Object byte[] 32
    $random = [Security.Cryptography.RandomNumberGenerator]::Create()
    try { $random.GetBytes($buffer); return [Convert]::ToBase64String($buffer) } finally { $random.Dispose() }
}

function Confirm-Exit([string]$step) {
    if ($LASTEXITCODE -ne 0) { throw "$step failed with exit code $LASTEXITCODE." }
}

function Start-TestApi {
    $process = Start-Process dotnet -ArgumentList 'bin/Debug/net10.0/Api.dll' -WorkingDirectory $apiRoot -WindowStyle Hidden -PassThru
    try {
        for ($attempt = 0; $attempt -lt 40; $attempt++) {
            $process.Refresh()
            if ($process.HasExited) { throw 'The API exited before it became ready.' }
            $status = curl.exe -s -o NUL -w '%{http_code}' https://localhost:5080/health/ready
            if ($status -eq '200') { return $process }
            Start-Sleep -Milliseconds 300
        }
        throw 'The local HTTPS API did not become ready.'
    } catch {
        if (-not $process.HasExited) { Stop-Process -InputObject $process }
        throw
    }
}

Push-Location $repository
try {
    foreach ($port in @(5080, 5173)) {
        if (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue) {
            throw "Stop the existing listener on port $port before running the isolated E2E fixture."
        }
    }
    dotnet dev-certs https --check --trust
    Confirm-Exit 'Checking the trusted local certificate'
    New-Item -ItemType Directory -Path $temporary | Out-Null
    $env:DEV_HTTPS_PASSPHRASE = New-TestSecret
    dotnet dev-certs https --export-path $certificate --password $env:DEV_HTTPS_PASSPHRASE --format PEM
    Confirm-Exit 'Exporting the local development certificate'
    $env:DEV_HTTPS_CERT = $certificate
    $env:DEV_HTTPS_KEY = $privateKey
    $env:DEV_API_CA = $certificate
    $env:NODE_EXTRA_CA_CERTS = $certificate
    $env:DEV_API_TARGET = 'https://localhost:5080'
    $env:DEV_HTTPS_PORT = '5173'
    $env:ASPNETCORE_ENVIRONMENT = 'Development'
    $env:ASPNETCORE_URLS = 'https://localhost:5080'
    $env:BrowserOrigins__0 = 'https://localhost:5173'
    $env:Jwt__SigningKey = New-TestSecret
    $database = 'IdentityHub_UiTest_' + [Guid]::NewGuid().ToString('N')
    $env:ConnectionStrings__IdentityHub = $SqlServer.TrimEnd(';') + ';Database=' + $database
    $env:Seed__Enabled = 'true'
    $env:Seed__Admin__Email = 'demo-admin@example.test'
    $env:Seed__Admin__Password = New-TestSecret
    $env:Seed__MemberOne__Email = 'demo-member-one@example.test'
    $env:Seed__MemberOne__Password = New-TestSecret
    $env:Seed__MemberTwo__Email = 'demo-member-two@example.test'
    $env:Seed__MemberTwo__Password = New-TestSecret
    $env:E2E_ADMIN_EMAIL = $env:Seed__Admin__Email
    $env:E2E_ADMIN_PASSWORD = $env:Seed__Admin__Password
    $env:E2E_PREVIEW = if ($UsePreview) { 'true' } else { 'false' }
    $env:E2E_SCREENSHOTS_DIR = if ($ScreenshotsDirectory) { [IO.Path]::GetFullPath((Join-Path $repository $ScreenshotsDirectory)) }
    dotnet ef database update --project Api --no-build
    Confirm-Exit 'Migrating the isolated fixture database'
    $server = Start-TestApi
    Set-Location $clientRoot
    if ($Spec) {
        npm.cmd run test:e2e -- @Spec
        Confirm-Exit 'The selected Playwright specs'
    } else {
        npm.cmd run test:e2e -- account.spec.ts admin.spec.ts
        Confirm-Exit 'The Playwright browser journeys'
        Stop-Process -InputObject $server
        if (-not $server.WaitForExit(5000)) { throw 'The first test API did not stop.' }
        $server = Start-TestApi
        npm.cmd run test:e2e -- boundaries.spec.ts
        Confirm-Exit 'The Playwright authentication boundaries'
    }
} finally {
    if ($null -ne $server -and -not $server.HasExited) { Stop-Process -InputObject $server }
    foreach ($file in @($certificate, $privateKey)) {
        if (Test-Path -LiteralPath $file -PathType Leaf) { Remove-Item -LiteralPath $file }
    }
    if (Test-Path -LiteralPath $temporary -PathType Container) { Remove-Item -LiteralPath $temporary }
    Pop-Location
}
