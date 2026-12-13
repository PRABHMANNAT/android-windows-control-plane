#Requires -Version 7.0
[CmdletBinding()]
param()
$ErrorActionPreference = 'Stop'
$api = 'http://127.0.0.1:8765/api'
$snapshot = Invoke-WebRequest "$api/settings" -TimeoutSec 10
$version = @($snapshot.Headers['X-Config-Version'])[0]
$settings = $snapshot.Content | ConvertFrom-Json
if (-not $version -or $null -eq $settings.pages -or $null -eq $settings.shortcuts) {
    throw 'The agent did not return a supported PhoneBox configuration.'
}
$old = $settings.pages | Where-Object id -eq 'focus'
if ($old) {
    $legacy = @($old.widgets).Count -eq 3 -and
        -not (Compare-Object @('agenda','timer','tasks') @($old.widgets.id)) -and
        -not (Compare-Object @('command','pomodoro','checklist') @($old.widgets.type))
    $installed = @($old.widgets).Count -eq 1 -and $old.widgets[0].id -eq 'focus-timer'
    if (-not ($legacy -or $installed)) { throw 'Page focus has a custom layout. Leaving it intact.' }
}
$html = Get-Content (Join-Path $PSScriptRoot 'focus-timer.html') -Raw -Encoding UTF8
$mime = @{ '.jpg' = 'image/jpeg'; '.webp' = 'image/webp'; '.woff2' = 'font/woff2' }
foreach ($match in [regex]::Matches($html, 'assets/[a-z0-9/-]+\.(?:jpg|webp|woff2)')) {
    $file = Join-Path $PSScriptRoot $match.Value
    $type = $mime[[IO.Path]::GetExtension($file)]
    $html = $html.Replace($match.Value, "data:$type;base64," + [Convert]::ToBase64String([IO.File]::ReadAllBytes($file)))
}

# The HTML sandbox has no storage. Use the same local value bridge as the launchers.
$curl = Join-Path $env:SystemRoot 'System32/curl.exe'
if (-not (Test-Path -LiteralPath $curl)) { throw 'Windows curl.exe is required to save the timer.' }
foreach ($spec in @(
    @{id='focus-save'; key='focus-session'; label='Save focus timer'; max=4294967295; step=0.00001}
    @{id='focus-style'; key='focus-style'; label='Save timer photo and sound'; max=11; step=1}
)) {
    $shortcut = @{
        id = $spec.id; label = $spec.label; cmd = $curl
        args = '--silent --show-error --fail --max-time 4 --request POST --header "Content-Type: application/json" --data {value} ' + "$api/push/$($spec.key)"
        value = @{ min = 0; max = $spec.max; step = $spec.step }
    }
    $existing = $settings.shortcuts | Where-Object id -eq $spec.id
    if (-not $existing) { $settings.shortcuts += $shortcut }
    elseif ($existing.cmd -ne $curl -or $existing.args -ne $shortcut.args -or
        $existing.toggle -or $existing.cwd -or $existing.value.min -ne 0 -or
        $existing.value.max -ne $spec.max -or $existing.value.step -ne $spec.step) {
        throw "Shortcut '$($spec.id)' is already in use."
    }
}
$page = [pscustomobject]@{
    id = 'focus'; title = 'Focus Timer'; enabled = $true; upright = $true; idleSec = 0
    appearance = @{ pagePadding = 0; gap = 0 }
    widgets = @(@{
        id = 'focus-timer'; type = 'html'; x = 0; y = 0; w = 12; h = 6
        upright = @{ x = 0; y = 0; w = 6; h = 12 }
        appearance = @{ style = 'seamless'; padding = 0; radius = 0; border = $false; shadow = $false }
        options = @{ html = $html; transparent = $true }
    })
}
if ($old) {
    if ($legacy) {
        $folder = Join-Path $env:LOCALAPPDATA 'PhoneBox/dashboard'
        [IO.Directory]::CreateDirectory($folder) | Out-Null
        $backup = Join-Path $folder ("Today-{0:yyyyMMdd-HHmmss}.json" -f (Get-Date))
        $old | ConvertTo-Json -Depth 100 | Out-File -LiteralPath $backup -Encoding utf8 -NoClobber
        Write-Output "Previous Today layout saved to $backup"
    }
    $settings.pages[[array]::IndexOf($settings.pages,$old)] = $page
} else {
    $settings.pages += $page
}
$body = [Text.Encoding]::UTF8.GetBytes(($settings | ConvertTo-Json -Depth 100))
Invoke-RestMethod "$api/settings" -Method Put -Headers @{ 'X-Config-Version' = $version } `
    -ContentType 'application/json; charset=utf-8' -Body $body -TimeoutSec 20 | Out-Null
Write-Output 'Focus Timer installed.'
