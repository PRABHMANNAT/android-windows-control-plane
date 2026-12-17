#Requires -Version 7.0
[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
$endpoint = 'http://127.0.0.1:8765/api/settings'
$html = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'laptop-stats.html') -Raw -Encoding UTF8
$glass = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'glass.css') -Raw -Encoding UTF8
$html = $html.Replace('<link rel="stylesheet" href="glass.css">', "<style>$glass</style>")
$font = [IO.File]::ReadAllBytes((Join-Path $PSScriptRoot 'assets/geist-latin.woff2'))
$html = $html.Replace('assets/geist-latin.woff2', 'data:font/woff2;base64,' + [Convert]::ToBase64String($font))
$snapshot = Invoke-WebRequest -Uri $endpoint -TimeoutSec 10
$settings = $snapshot.Content | ConvertFrom-Json
$version = @($snapshot.Headers['X-Config-Version'])[0]
if (-not $version -or $null -eq $settings.pages) {
    throw 'The agent did not return a supported PhoneBox configuration.'
}

$laptop = $settings.pages | Where-Object id -eq 'desk'
if (-not $laptop) {
    $laptop = [pscustomobject]@{ id = 'desk'; title = 'Laptop'; enabled = $true; widgets = @() }
    $settings.pages += $laptop
}
$storage = $settings.pages | Where-Object id -eq 'laptop-storage'
if ($storage -and ($storage.widgets.Count -ne 1 -or $storage.widgets[0].id -ne 'laptop-storage')) {
    throw "Page 'laptop-storage' is already in use."
}
if ($laptop.widgets.Count -and ($laptop.widgets.Count -ne 1 -or $laptop.widgets[0].id -ne 'laptop-stats')) {
    throw 'The desk page has a custom layout.'
}
$settings.pages = @($settings.pages | Where-Object id -ne 'laptop-storage')
$laptop.title = 'Performance'
$laptop | Add-Member -NotePropertyName upright -NotePropertyValue $true -Force
$laptop.widgets = @(@{
    id = 'laptop-stats'; type = 'html'; x = 0; y = 0; w = 12; h = 6
    upright = @{ x = 0; y = 0; w = 6; h = 12 }
    options = @{ html = $html; transparent = $true }
    appearance = @{ style = 'seamless'; padding = 0; border = $false; shadow = $false }
})

$body = [Text.Encoding]::UTF8.GetBytes(($settings | ConvertTo-Json -Depth 100))
Invoke-RestMethod -Uri $endpoint -Method Put -Headers @{ 'X-Config-Version' = $version } `
    -ContentType 'application/json; charset=utf-8' -Body $body -TimeoutSec 20 | Out-Null

Write-Output 'Installed Performance with both tabs.'
