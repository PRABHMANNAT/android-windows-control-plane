#Requires -Version 7.0
[CmdletBinding()]
param(
    [ValidateSet('auto','portrait','landscape')]
    [string]$Orientation = 'auto'
)

$ErrorActionPreference = 'Stop'
$endpoint = 'http://127.0.0.1:8765/api/settings'
$snapshot = Invoke-WebRequest -Uri $endpoint -TimeoutSec 10
$version = @($snapshot.Headers['X-Config-Version'])[0]
$settings = $snapshot.Content | ConvertFrom-Json
if (-not $version -or -not $settings.display -or -not $settings.pages) {
    throw 'The agent did not return a supported PhoneBox configuration.'
}

# Each stack fills the six-column portrait grid. The order here is top to bottom.
$stacks = @{
    'laptop-control-deck' = [ordered]@{
        'laptop-deck-header' = 1; 'laptop-deck-mic' = 4
        'laptop-deck-volume' = 3; 'laptop-deck-output' = 4
    }
    'laptop-media-system' = [ordered]@{
        'laptop-media-header' = 2; 'laptop-deck-media' = 5; 'laptop-deck-mixer' = 5
    }
    'laptop-desktop-mouse' = [ordered]@{ 'desktop-mouse' = 10; 'desktop-switcher' = 2 }
    'services' = [ordered]@{ uptime = 4; deploys = 4; activity = 4 }
    'focus' = [ordered]@{ timer = 4; agenda = 4; tasks = 4 }
    'notifications' = [ordered]@{ 'notification-sessions' = 4; 'windows-inbox' = 8 }
}
$fullScreens = @('dual-clock','desk','laptop-storage','laptop-system-controls',
    'ai-launcher','web-launcher','project-launcher','usage','github-activity')
$updated = 0
foreach ($page in $settings.pages) {
    $timer = $page.id -eq 'focus' -and $page.widgets[0].id -eq 'focus-timer'
    if ($page.id -in $fullScreens -or $timer) {
        if ($page.widgets.Count -ne 1 -or $page.widgets[0].type -ne 'html') { continue }
        $stack = [ordered]@{ $page.widgets[0].id = 12 }
    } elseif ($stacks.ContainsKey($page.id)) {
        $stack = $stacks[$page.id]
        if ($page.id -eq 'laptop-control-deck' -and 'laptop-media-header' -in $page.widgets.id) {
            $stack = $stacks['laptop-media-system']
        }
        # Missing places hide widgets in PhoneBox. Leave custom compositions intact.
        if ($page.widgets.Count -ne $stack.Count -or
            (Compare-Object @($stack.Keys) @($page.widgets.id))) {
            Write-Warning "Skipping customized page '$($page.id)'."
            continue
        }
    } else { continue }

    $row = 0
    foreach ($id in $stack.Keys) {
        $widget = $page.widgets | Where-Object id -eq $id
        $place = @{ x = 0; y = $row; w = 6; h = $stack[$id] }
        $widget | Add-Member -NotePropertyName upright -NotePropertyValue $place -Force
        $row += $stack[$id]
    }
    $page | Add-Member -NotePropertyName upright -NotePropertyValue $true -Force
    if (-not $timer -and $page.id -in 'services','focus','notifications') {
        $page | Add-Member -NotePropertyName appearance -NotePropertyValue @{
            style = 'flat'; gap = 8; pagePadding = 8; padding = 12; radius = 18
            font = 'sans'; fontScale = 120; textColor = '#F4F6FA'; border = $true; shadow = $false
            controlColor = '#E6EFFA'; controlFill = 12
        } -Force
    }
    $updated++
}
if (-not $updated) { throw 'Install the dashboard pages first.' }
$settings.display.orientation = $Orientation
$request = @{
    Uri = $endpoint; Method = 'Put'; Headers = @{ 'X-Config-Version' = $version }
    ContentType = 'application/json; charset=utf-8'; TimeoutSec = 20
    Body = [Text.Encoding]::UTF8.GetBytes(($settings | ConvertTo-Json -Depth 100))
}
Invoke-RestMethod @request | Out-Null
Write-Output "Applied $updated portrait layouts. Orientation set to $Orientation."
