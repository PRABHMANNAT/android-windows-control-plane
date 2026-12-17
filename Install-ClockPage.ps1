#Requires -Version 7.0
[CmdletBinding()]
param([string]$GoldenTempleWebp)

$ErrorActionPreference = 'Stop'
$api = 'http://127.0.0.1:8765/api'
$endpoint = "$api/settings"
$pageId = 'dual-clock'
$widgetId = 'india-sydney'
$html = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'clock.html') -Raw -Encoding UTF8
$font = 'data:font/woff2;base64,' + [Convert]::ToBase64String([IO.File]::ReadAllBytes((Join-Path $PSScriptRoot 'assets/geist-latin.woff2')))
$html = $html.Replace('assets/geist-latin.woff2', $font)
foreach ($filename in @('golden-temple.webp', 'sydney-opera-house.webp')) {
    $asset = "assets/$filename"
    $photoPath = Join-Path $PSScriptRoot $asset
    if ($filename -eq 'golden-temple.webp' -and $GoldenTempleWebp) {
        $photoPath = (Get-Item -LiteralPath $GoldenTempleWebp).FullName
        $html = $html.Replace('data-zone="Asia/Kolkata"', 'data-zone="Asia/Kolkata" data-custom-temple')
    }
    $bytes = [IO.File]::ReadAllBytes($photoPath)
    $html = $html.Replace('src="' + $asset + '"', 'src="data:image/webp;base64,' + [Convert]::ToBase64String($bytes) + '"')
}

$snapshot = Invoke-WebRequest -UseBasicParsing -Uri $endpoint -TimeoutSec 10
$settings = $snapshot.Content | ConvertFrom-Json
$version = @($snapshot.Headers['X-Config-Version'])[0]
if (-not $version -or -not $settings.display -or $null -eq $settings.pages) {
    throw 'The agent did not return a supported PhoneBox configuration.'
}

$page = $settings.pages | Where-Object id -eq $pageId
if ($page) {
    if (@($page.widgets).Count -ne 1 -or $page.widgets[0].id -ne $widgetId -or $page.widgets[0].type -ne 'html') {
        throw "Page '$pageId' is already in use."
    }
} else {
    $page = [pscustomobject]@{
        id = $pageId
        title = 'World Clock'
        enabled = $true
        idleSec = 0
        widgets = @([pscustomobject]@{
            id = $widgetId
            type = 'html'
            x = 0
            y = 0
            w = 12
            h = 6
        })
    }
}

$page.enabled = $true
$page | Add-Member -NotePropertyName appearance -NotePropertyValue @{ pagePadding = 0 } -Force
$page.widgets[0] | Add-Member -NotePropertyName appearance -NotePropertyValue @{
    style = 'seamless'
    padding = 0
    radius = 0
    border = $false
    shadow = $false
    useGlobalFill = $false
    widgetFill = 0
} -Force
$page.widgets[0] | Add-Member -NotePropertyName options -NotePropertyValue @{
    html = $html
    transparent = $true
} -Force

# The native pager keeps a bottom inset. A matching page picture fills it without changing other pages.
$backdrop = $null
if (-not $page.photoBg.enabled -or $page.photoBg.source -eq 'image') {
    $picture = Invoke-WebRequest -Uri "$api/wallpaper?page=$pageId" -TimeoutSec 10 -SkipHttpErrorCheck
    if ($picture.StatusCode -eq 404) {
        $backdrop = [IO.File]::ReadAllBytes((Join-Path $PSScriptRoot 'assets/clock-backdrop.png'))
        $page | Add-Member -NotePropertyName photoBg -NotePropertyValue @{ enabled = $true; source = 'image'; dim = 0; blur = 0 } -Force
    } elseif ($picture.StatusCode -ne 200) {
        throw "Could not check the World Clock background (HTTP $($picture.StatusCode))."
    }
}

$settings.pages = @($page) + @($settings.pages | Where-Object id -ne $pageId)
$settings.display | Add-Member -NotePropertyName homePage -NotePropertyValue $pageId -Force
$body = [Text.Encoding]::UTF8.GetBytes(($settings | ConvertTo-Json -Depth 100))
$saved = Invoke-RestMethod -Uri $endpoint -Method Put -Headers @{ 'X-Config-Version' = $version } `
    -ContentType 'application/json; charset=utf-8' -Body $body -TimeoutSec 20
if ($backdrop) {
    if (-not $saved.version) { throw 'PhoneBox did not return the saved clock configuration version.' }
    Invoke-RestMethod -Uri "$endpoint/wallpaper?page=$pageId" -Method Post -Headers @{ 'X-Config-Version' = $saved.version } `
        -ContentType 'image/png' -Body $backdrop -TimeoutSec 10 | Out-Null
}

Write-Output 'World Clock is now the first PhoneBox page.'
