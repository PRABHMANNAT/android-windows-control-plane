# Android–Windows Control Plane

Turn an old Android phone into a second control panel for your Windows laptop. Use it as a trackpad, switch virtual desktops, control audio, or check performance and coding usage without leaving the app on your laptop.

The dashboard runs on [PhoneBox](https://github.com/ersinkoc/phonebox) over USB or paired Wi-Fi and adapts to portrait and landscape. The layout was built for PhoneBox 0.11.6. The Glass performance settings and USB trackpad were verified with PhoneBox 0.11.7 on a Xiaomi Redmi 6A and Windows 11.

[First-time setup](#first-time-setup) · [Update an existing dashboard](#update-an-existing-dashboard) · [Screens](#screens) · [Troubleshooting](#troubleshooting)

![Glass dashboard in landscape with the twelve screens in the All pages picker](assets/all-pages-preview.png)

## Update an existing dashboard

If Glass is already installed, run these commands from your existing checkout while the PhoneBox agent is running. Your phone picks up the settings from the Windows agent.

```powershell
git pull --ff-only
node .\Install-Lite.cjs --glass
```

| Mode | Command | Result |
| --- | --- | --- |
| Glass with performance settings | `node .\Install-Lite.cjs --glass` | Keeps the translucent cards, gradients, wallpaper, and photo screens. Reduces blur over dashboard gradients and decorative motion. The trackpad gets more usable space and easier-to-tap controls. |
| Lite | `node .\Install-Lite.cjs` | Keeps the same trackpad improvements and uses solid, high-contrast panels without live blur in dashboard widgets. |
| Remove performance settings | `node .\Install-Lite.cjs --off` | Removes the performance styling and restores the previous display and trackpad settings. |

Both performance modes use PhoneBox's slide transition for page changes. The selected mode applies to all connected panels. If you rerun the Glass installer or replace a dashboard widget, reapply the mode afterward. [Performance installer](Install-Lite.cjs)

## First-time setup

### 1. Connect the phone

Install the PhoneBox Windows agent and Android app. On the laptop, have Git, PowerShell 7, and Node.js 18 or newer available. [PhoneBox releases](https://github.com/ersinkoc/phonebox/releases) · [PhoneBox setup guide](https://github.com/ersinkoc/phonebox/blob/v0.11.7/docs/SETUP.md)

- **USB** — Use a data cable, enable USB debugging under Android's Developer options, and accept the authorization prompt on the phone. Open the PhoneBox app and check that it connects. If you have `adb` on your PATH, `adb devices` should list the phone as `device`.
- **Wi-Fi** — In the Windows agent, enable Wi-Fi under **Settings → General → Wi-Fi & Tailscale**, save, then restart when prompted. Choose **Pair a phone over Wi-Fi**, scan the QR code, and confirm the matching code. [PhoneBox connection guide](https://github.com/ersinkoc/phonebox/blob/v0.11.7/docs/SETUP.md#wi-fi--tailscale)

### 2. Install the screens

Run the commands from PowerShell while the Windows agent is running at `http://127.0.0.1:8765`. Replace `PRABHMANNAT` in `-Login` with the public GitHub profile you want to display. Omit the notifications installer if you do not want to mirror Windows notifications. The Services page is [configured separately](#services).

```powershell
git clone https://github.com/PRABHMANNAT/android-windows-control-plane.git
cd android-windows-control-plane

pwsh -NoProfile -File .\Install-ClockPage.ps1
pwsh -NoProfile -File .\Install-LaptopStats.ps1
pwsh -NoProfile -File .\Install-ControlDeck.ps1
pwsh -NoProfile -File .\Install-DesktopMouse.ps1
pwsh -NoProfile -File .\Install-AiLauncher.ps1
pwsh -NoProfile -File .\Install-AiLauncher.ps1 -Screen Websites
pwsh -NoProfile -File .\Install-CodexUsage.ps1
pwsh -NoProfile -File .\Install-GitHubActivity.ps1 -Login PRABHMANNAT
pwsh -NoProfile -File .\Install-Notifications.ps1
pwsh -NoProfile -File .\Install-FocusTimer.ps1
```

### 3. Apply the layout and Glass

In the PhoneBox settings under **Pages**, disable any enabled main pages outside this dashboard before applying Glass. The Glass installer stops when it finds an enabled main page it does not recognize. Run the layout installer first, the Glass installer second, then enable the optional Glass performance settings.

```powershell
pwsh -NoProfile -File .\Install-ResponsiveLayout.ps1
node .\Install-Glass.cjs
node .\Install-Lite.cjs --glass
```

On the phone, tap the four-square button to open **All pages**, then choose **Desktops & Mouse** and swipe the trackpad to check that the Windows cursor moves. Tap **Back** in the picker to return to the previous page. The picker stays out of the regular swipe order. Long-press an empty native page margin to open PhoneBox's own overview.

## Screens

| Screen | What you can do |
| --- | --- |
| World Clock | Read the 12-hour clocks for India and Sydney. The phone handles Sydney daylight saving time. |
| Performance | Chart the last minute of CPU, GPU, memory, and GPU temperature. Open **Storage & network** for drive C and transfer rates. |
| Audio & Media | Control the microphone, volume, and output device. Switch to **Playback** for the active player and per-app mixer. |
| Desktops & Mouse | Move the pointer, scroll, click, edit, and switch virtual desktops. |
| Laptop Controls | Open Windows Settings, take a screenshot, lock the PC, or use other Windows shortcuts. |
| AI & Apps | Launch desktop apps or AI sites from an editable grid. |
| Web Hub | Open websites and project links in the laptop's browser. Each tab has its own saved tile selection. |
| Usage | Check Codex and Claude allowance rings. When Claude quota is unavailable, see local Claude Code token totals for 24 hours or seven days. |
| GitHub | View public contributions, streaks, and a seven-day commit summary for a GitHub profile. |
| Notifications | Read new Windows toast notifications and view coding sessions. Optionally respond to Codex permission prompts. |
| Services | Check site availability and optionally show Vercel production deployment status. |
| Focus Timer | Start a focus session or break, set a custom countdown, and browse photos of the Five Takhts. |

## Using the dashboard

### Laptop controls

- **Trackpad** — Slide to move the pointer, tap to click, and hold then move to drag. Use two fingers or the right edge to scroll, or tap with two fingers to right-click. **Desks** opens the virtual desktop controls. **More** opens app switching and additional keys. The dedicated click buttons use the [local C# helper](MouseClick.cs).
- **Audio & Media** — Use **Audio** for the default microphone, volume, and sound output. Use **Playback** for media and the app mixer. Switching tabs can briefly reload the shared page for connected phones. [PhoneBox Control Deck](https://github.com/ersinkoc/phonebox/blob/v0.11.7/docs/GUIDE.md#control-deck)
- **Laptop Controls** — The shortcut cards show their key combinations. Lock, Reset Display, and Close Apps require confirmation. Close Apps asks eligible visible windows to close normally, so apps can still show save prompts. [Laptop Controls preview](assets/laptop-controls-preview.png)
- **Launchers** — On **AI & Apps** or **Web Hub**, use **Edit** and **Save** to choose which tiles appear. Website shortcuts open in the Windows browser using its existing sign-ins.

### Clocks, layout, and focus

- **Orientation** — The layout installer defaults to `-Orientation auto`. Use `-Orientation portrait` or `-Orientation landscape` with [Install-ResponsiveLayout.ps1](Install-ResponsiveLayout.ps1) to lock it. In portrait, the trackpad sits above the shortcuts and the India and Sydney clocks stack vertically.
- **World Clock** — The installer makes this the home screen. To use your own India clock photo, run `pwsh -NoProfile -File .\Install-ClockPage.ps1 -GoldenTempleWebp 'C:\path\to\temple.webp'`. The photo is embedded for offline display.
- **Performance** — Tap a metric to change the chart while keeping its recent samples. [Performance preview](assets/laptop-preview.png) · [Storage and network preview](assets/storage-network-preview.png)
- **Focus Timer** — Pick a preset such as **25 min** or **5 min**, or enter a custom duration. Pause a running timer to change its length. The bell enables a completion sound. Leave the page open to hear it. The photo rotates every 15 seconds while the page is visible. Use the pause button on the photo to hold it without pausing the timer.
- **Desk display** — Enable **Keep awake** and **Open on connect** in PhoneBox if you want the phone to stay ready. For steady brightness, use a manual Android brightness level and review PhoneBox's automatic brightness, Night mode, and **Idle dim** settings. [PhoneBox display guide](https://github.com/ersinkoc/phonebox/blob/v0.11.7/docs/GUIDE.md)

### Codex permission prompts

To opt in, run `pwsh -NoProfile -File .\Install-Notifications.ps1 -EnableCodexApprovals`. Open a new Codex session and review the PhoneBox `PermissionRequest` hook under **Settings → Hooks** or `/hooks` in the CLI. The connected phone shows **Allow** and **Deny** for supported requests. If the phone is unavailable or the request expires, Codex falls back to its normal prompt. The notification inbox mirrors new toast text and its **Clear** button clears the phone inbox. [PhoneBox permission prompt guide](https://github.com/ersinkoc/phonebox/blob/v0.11.7/docs/GUIDE.md#ai-agent-permission-prompts)

### Services

Add a native **Website status** widget in PhoneBox with the URLs you want to check. To show Vercel production status, add a **Command** widget and point it at the bundled helper with an absolute path. It uses your signed-in Vercel CLI to read deployment status. Include `-TeamId` for team projects. [Vercel helper](examples/Get-VercelProductionStatus.ps1) · [Vercel CLI API command](https://vercel.com/docs/cli/api)

```powershell
& 'C:\path\to\android-windows-control-plane\examples\Get-VercelProductionStatus.ps1' -ProjectId 'prj_first','prj_second' -TeamId 'team_example'
```

The Glass installer recognizes an existing Services page with ID `services` and widget IDs `uptime`, `deploys`, and `activity`. If you build a different Services layout, leave that page disabled when running the Glass installer.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| An installer cannot reach the agent | Open `http://127.0.0.1:8765` on the laptop. Start the Windows agent if its settings page is unavailable. |
| The phone does not connect over USB | Try a data cable and check the debugging prompt on the phone. If `adb devices` says `unauthorized`, accept the prompt on the phone and check again. |
| Glass reports `Unrecognized page` or `Unexpected layout` | Disable unfamiliar main pages in PhoneBox settings. If you customized Services or Notifications, check the page and widget IDs against the expected layout before rerunning Glass. [Glass installer](Install-Glass.cjs) |
| Glass styling is missing after reinstalling a page | Rerun the layout and Glass installers, then reapply the performance mode. Glass saves its previous layouts under `%LOCALAPPDATA%\PhoneBox\dashboard\pre-obsidian-*.json`. |

## How it works

```mermaid
flowchart LR
    Metrics["Windows system metrics"] --> Agent["PhoneBox Windows agent"]
    Collectors["Node.js collectors and PowerShell scripts"] -->|Local HTTP| Agent
    Agent -->|Metrics and alerts| Panel["Android dashboard"]
    Panel -->|Touch input and shortcut IDs| Agent
    Agent -->|Mouse and keyboard input| Windows["Active Windows app"]
    Agent <-->|Permission requests and decisions| Codex["Optional Codex hook"]
```

Fonts and images are bundled for offline rendering. The laptop fetches public feeds, site checks, and Vercel status. Copy and Paste send Windows keyboard shortcuts, so the clipboard contents stay on the laptop.

The usage collector sends aggregate Claude Code token counts and sample times from `~/.claude/projects` to the local agent for the fallback display. It refreshes at sign-in and every 15 minutes. The Codex collector keeps two days of quota samples on the laptop. The public Codex reset feed refreshes at sign-in and every 15 minutes. [NextReset dataset](https://nextreset.org/developers/#dataset-codex) · [OpenAI Codex reset guide](https://help.openai.com/en/articles/20001498-how-resets-work-in-codex)

The GitHub collector refreshes at sign-in and hourly using public data. Contributions include multiple kinds of activity. The commit chart uses indexed default-branch commits by author date in UTC. [Profile contributions](https://docs.github.com/en/account-and-profile/reference/profile-contributions-reference) · [Commit search](https://docs.github.com/en/search-github/searching-on-github/searching-commits)

Run `node --test glass.test.cjs lite.test.cjs` to check the Glass and performance installers without updating a connected phone.

## Credits

- Focus Timer uses a framed preview of [Akal Takht Sahib at night](https://commons.wikimedia.org/wiki/File:2017_illuminated_Akal_Takht_west_side_entrance_Golden_temple_Amritsar.jpg) by Ms Sarah Welch via Wikimedia Commons under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The other five photos are the project owner's selections.
- The clock photos are by Raavimohantydelhi and Tim Sheerman-Chase. [Golden Temple original and CC BY-SA 4.0 license](https://commons.wikimedia.org/wiki/File:Harmandir_Sahib_Glowing_Golden_Temple.jpg) · [Sydney Opera House original and CC BY 2.0 license](https://commons.wikimedia.org/wiki/File:Sydney_Opera_House,_Bennelong_Point,_Sydney,_NSW,_Australia_-_2006.jpg)
- Geist is bundled under the [SIL Open Font License](assets/geist-OFL.txt).
- The launchers use [Lobe Icons](assets/launcher/lobe-icons-LICENSE.txt), [Devicon](assets/launcher/devicon-LICENSE.txt), [SVG Logos](https://icon-sets.iconify.design/logos/), and the [Outlook icon](assets/websites/vscode-icons-LICENSE.txt).
