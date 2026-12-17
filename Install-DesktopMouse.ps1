#Requires -Version 7.0
[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
$endpoint = 'http://127.0.0.1:8765/api/settings'
$snapshot = Invoke-WebRequest -Uri $endpoint -TimeoutSec 10
$version = @($snapshot.Headers['X-Config-Version'])[0]
$settings = $snapshot.Content | ConvertFrom-Json
if (-not $version -or $null -eq $settings.pages -or $null -eq $settings.shortcuts) {
    throw 'The agent did not return a supported PhoneBox configuration.'
}
$pageId = 'laptop-desktop-mouse'
$existing = $settings.pages | Where-Object id -eq $pageId
if ($existing -and -not ($existing.widgets | Where-Object id -eq 'desktop-switcher')) {
    throw "Page '$pageId' is already in use."
}
$pages = [Collections.Generic.List[object]]::new([object[]]@($settings.pages | Where-Object id -ne $pageId))
$controls = $pages | Where-Object id -eq 'laptop-system-controls'
if (-not $controls -or -not ($pages | Where-Object id -eq 'laptop-control-deck')) {
    throw 'Install the Control Deck before adding the desktop and mouse page.'
}

$dashboard = Join-Path $env:LOCALAPPDATA 'PhoneBox/dashboard'
$mouseHelper = Join-Path $dashboard 'PhoneBoxMouseClick.exe'
$shortcuts = @(
    @{ id = 'desktop-create'; label = 'New desktop'; cmd = 'builtin:keys'; args = 'win+ctrl+d' }
    @{ id = 'desktop-previous'; label = 'Previous desktop'; cmd = 'builtin:keys'; args = 'win+ctrl+left' }
    @{ id = 'desktop-next'; label = 'Next desktop'; cmd = 'builtin:keys'; args = 'win+ctrl+right' }
    @{ id = 'desktop-overview'; label = 'Task View'; cmd = 'builtin:keys'; args = 'win+tab' }
    @{ id = 'desktop-copy'; label = 'Copy'; cmd = 'builtin:keys'; args = 'ctrl+c' }
    @{ id = 'desktop-paste'; label = 'Paste'; cmd = 'builtin:keys'; args = 'ctrl+v' }
    @{ id = 'desktop-select'; label = 'Select all'; cmd = 'builtin:keys'; args = 'ctrl+a' }
    @{ id = 'desktop-undo'; label = 'Undo'; cmd = 'builtin:keys'; args = 'ctrl+z' }
    @{ id = 'desktop-redo'; label = 'Redo'; cmd = 'builtin:keys'; args = 'ctrl+y' }
    @{ id = 'desktop-back'; label = 'Back'; cmd = 'builtin:keys'; args = 'alt+left' }
    @{ id = 'desktop-forward'; label = 'Forward'; cmd = 'builtin:keys'; args = 'alt+right' }
    @{ id = 'desktop-switch'; label = 'Switch apps'; cmd = 'builtin:keys'; args = 'alt+tab' }
    @{ id = 'desktop-escape'; label = 'Escape'; cmd = 'builtin:keys'; args = 'esc' }
    @{ id = 'desktop-enter'; label = 'Enter'; cmd = 'builtin:keys'; args = 'enter' }
    @{ id = 'desktop-left'; label = 'Left click'; cmd = $mouseHelper; args = 'left' }
    @{ id = 'desktop-right'; label = 'Right click'; cmd = $mouseHelper; args = 'right' }
    @{ id = 'desktop-double'; label = 'Double click'; cmd = $mouseHelper; args = 'double' }
    @{ id = 'desktop-middle'; label = 'Middle click'; cmd = $mouseHelper; args = 'middle' }
)
foreach ($shortcut in $shortcuts) {
    $match = $settings.shortcuts | Where-Object id -eq $shortcut.id
    if (-not $match) {
        $settings.shortcuts += $shortcut
    } elseif ($match.cmd -ne $shortcut.cmd -or $match.args -ne $shortcut.args -or $match.toggle -or $match.value -or $match.cwd) {
        throw "Shortcut '$($shortcut.id)' is already in use."
    }
}

$html = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'desktop-mouse.html') -Raw -Encoding UTF8
$font = 'data:font/woff2;base64,' + [Convert]::ToBase64String([IO.File]::ReadAllBytes((Join-Path $PSScriptRoot 'assets/geist-latin.woff2')))
$html = $html.Replace('assets/geist-latin.woff2', $font)
$page = [pscustomobject]@{
    id = $pageId; title = 'Desktops & Mouse'; enabled = $true
    appearance = @{ gap = 5; pagePadding = 5 }
    widgets = @(
        @{
            id = 'desktop-switcher'; type = 'html'; x = 0; y = 0; w = 2; h = 6
            options = @{ html = $html; transparent = $true }
            appearance = @{ style = 'borderless'; padding = 0; border = $false; shadow = $false }
        }
        @{
            id = 'desktop-mouse'; type = 'trackpad'; x = 2; y = 0; w = 10; h = 6
            options = @{
                title = 'Trackpad'
                control = $true; sensitivity = 0.9; acceleration = $true
                scrollBar = 'right'; scrollBarWidth = 34; inertialScroll = $false
                holdDuration = 400; haptics = 'light'
            }
            appearance = @{ style = 'borderless'; padding = 0; border = $false; shadow = $false
                            font = 'sans'; fontScale = 115; textColor = '#f4f5f7' }
        }
    )
}
$pages.Insert($pages.IndexOf($controls), $page)
$settings.pages = $pages.ToArray()
$request = @{
    Uri = $endpoint; Method = 'Put'; Headers = @{ 'X-Config-Version' = $version }
    ContentType = 'application/json; charset=utf-8'; TimeoutSec = 20
    Body = [Text.Encoding]::UTF8.GetBytes(($settings | ConvertTo-Json -Depth 100))
}
# Compile locally with Windows' .NET Framework compiler. The helper exits after one click.
$compiler = Join-Path $env:WINDIR 'Microsoft.NET/Framework64/v4.0.30319/csc.exe'
$source = Join-Path $PSScriptRoot 'MouseClick.cs'
[IO.Directory]::CreateDirectory($dashboard) | Out-Null
$temporary = Join-Path $dashboard ("MouseClick-{0}.exe" -f [guid]::NewGuid())
try {
    & $compiler /nologo /target:winexe /optimize+ "/out:$temporary" $source
    if ($LASTEXITCODE -ne 0) { throw 'Could not build the mouse button helper.' }
    [IO.File]::Move($temporary, $mouseHelper, $true)
} finally {
    if (Test-Path -LiteralPath $temporary) { Remove-Item -LiteralPath $temporary }
}
Invoke-RestMethod @request | Out-Null
Write-Output 'Installed Desktops & Mouse before Laptop Controls.'
