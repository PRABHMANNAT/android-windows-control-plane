# Android–Windows Control Plane

Turn an old Android phone into a USB or Wi-Fi control panel for your Windows laptop. Use it as a trackpad, switch virtual desktops, check GPU temperature, or respond to a Codex permission request while your work stays full-screen.

Built on [PhoneBox](https://github.com/ersinkoc/phonebox), the project includes 12 screens that adapt to portrait and landscape. Tested on a Xiaomi Redmi 6A with Windows 11.

![All pages in landscape](assets/all-pages-preview.png)

Tap the four-square button to open **All pages**. Pick a screen or tap **Back** to return. The picker is a PhoneBox subpage, so it stays out of normal swiping and rotation. The original PhoneBox overview remains accessible by long-pressing an empty native page margin.

![Performance preview with recorded laptop readings](assets/laptop-preview.png)

## How it works

The Windows agent collects system metrics and runs the actions you choose. The phone renders the dashboard and sends touch input back over the paired connection.

```mermaid
flowchart LR
    Metrics["Windows system metrics"] --> Agent["PhoneBox agent"]
    Collectors["Node.js collectors and PowerShell scripts"] -->|Local HTTP| Agent
    Agent -->|Telemetry and alerts| Panel["Android dashboard"]
    Panel -->|Gestures and shortcut IDs| Agent
    Agent -->|Mouse and keyboard input| Windows["Active Windows app"]
    Agent <-->|Permission requests and decisions| Codex["Codex hook"]
```

For example, tapping **Copy** sends a shortcut ID to the agent. The agent presses Ctrl+C in the active Windows app. **Paste** works the same way with Ctrl+V, so the clipboard contents stay on the laptop.

The dashboard uses bundled fonts and images. Charts keep one minute of samples in memory while open. The laptop handles internet access for public feeds, site checks, and Vercel status.

## Screens

| Screen | What it shows |
| --- | --- |
| World Clock | Large 12-hour clocks for India and Sydney, with compact dates and landmark photos below. The phone handles Sydney daylight saving time. |
| Performance | Overview charts CPU, GPU, memory and GPU temperature over the last minute. Storage & network shows drive C and two transfer rates. |
| Audio & Media | Switch between microphone, volume and output controls on Audio and the player and app mixer on Playback. |
| Desktops & Mouse | A wide trackpad with dedicated clicks, editing shortcuts and virtual desktop controls. |
| Laptop Controls | Twelve app-style Windows shortcuts with their key combinations, including capture, display recovery, notifications, and closing apps. A tab bar links the four control pages. |
| AI & Apps | Sixteen shortcuts to installed Windows apps and AI websites, with an editable grid. |
| Web Hub | Websites and Projects have separate tabs and independent visibility settings. |
| Usage | Matching Codex and Claude rings show remaining allowances. When Claude quota is unavailable, switch between 24 hours and 7 days of local Claude Code tokens, including cache reads and writes. Tap **Resets** for the public Codex feed. |
| GitHub | A public profile contribution heatmap with current and longest streaks, seven days of public commits, and recent commit details. |
| Notifications | Windows toast notifications and live coding sessions. A trusted Codex hook lets you allow or deny individual permission requests on the phone. |
| Services | Website availability and optional Vercel production deployment status. |
| Focus Timer | A countdown with five presets, custom durations, an end-time readout, and a gallery of the Five Takhts. |

## Set up the USB connection

1. Install the Windows agent and Android app from the official [PhoneBox releases](https://github.com/ersinkoc/phonebox/releases). The glass dashboard targets PhoneBox 0.11.6. [PhoneBox installation guide](https://github.com/ersinkoc/phonebox#install)
2. Enable USB debugging on the phone, connect it, and confirm the laptop's debugging prompt on the phone. Run `adb devices` and confirm it shows the phone as `device`.
3. Open PhoneBox and check that the agent and panel can communicate. The scripts use `http://127.0.0.1:8765`. For wireless use, enable Wi-Fi in PhoneBox settings and pair the phone while USB is connected. Check the connection after unplugging on the same Wi-Fi.

## Install the screens

Run the installers you want from a PowerShell 7 session while PhoneBox is running. The usage and GitHub collectors also require Node.js 18 or newer. Replace the GitHub login with the public profile you want to display.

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
pwsh -NoProfile -File .\Install-ResponsiveLayout.ps1
node .\Install-Glass.cjs
```

## Glass dashboard

Run [Install-Glass.cjs](Install-Glass.cjs) with Node.js 18+ after the page installers and responsive layout. It needs the Audio & Media layouts from Install-ControlDeck. It embeds [obsidian.css](obsidian.css) into the HTML widgets, styles native cards, and replaces the small dot bar with [All pages](all-pages.html). It preserves an existing wallpaper. With no wallpaper it installs the dark gradient from `assets/obsidian.png`. The installer saves the previous layouts and display preferences locally under `%LOCALAPPDATA%\PhoneBox\dashboard\pre-obsidian-*.json`.

After reinstalling screens or changing page titles or order, rerun the responsive layout and then the glass installer to refresh navigation. The installer targets the twelve dashboard screens listed above. It stops if an unfamiliar main page is enabled.

## Dashboard performance settings

With PhoneBox running, apply these settings after installing the Glass dashboard. Glass keeps the original translucent panels, gradients, wallpaper, and photo screens. This option reduces blur over dashboard gradients and removes decorative widget motion. It gives the trackpad more usable space and makes its controls easier to tap. It also uses PhoneBox's slide transition for page changes. The setting applies to all connected panels.

```powershell
node .\Install-Lite.cjs --glass
```

Run `node .\Install-Lite.cjs` for the optional solid-panel Lite mode, or `node .\Install-Lite.cjs --off` to remove the performance settings and restore your previous display and trackpad settings. If you reinstall Glass or replace a dashboard widget, rerun the command for the mode you use.

## Portrait and landscape

Run [Install-ResponsiveLayout.ps1](Install-ResponsiveLayout.ps1) before the glass installer. It enables automatic rotation in PhoneBox and assigns portrait positions to the installed dashboard widgets. To lock the panel, run the script with `-Orientation portrait` or `-Orientation landscape`. Use `-Orientation auto` to follow the phone again.

In portrait, India sits above Sydney, the performance graph sits above its metric selector, and the contribution calendar wraps into two bands. Laptop Controls uses three columns. The launchers keep their saved visibility settings across both layouts. The trackpad sits above two rows of buttons in portrait and beside two columns on the left in landscape.

The clock installer makes World Clock the first page and the home screen. The laptop installer combines Desk and Storage & Network into Performance. Tap CPU, GPU, Memory or GPU temp to switch the large graph while keeping the last minute of samples. The installers embed `glass.css` for offline display. The GPU chart automatically scales to the last minute’s peak. Each chart shows its range along the bottom. Open `clock.html` in a browser to preview the clocks. [Storage & Network preview](assets/storage-network-preview.png)

Use a local portrait WebP for the India clock with `pwsh -NoProfile -File .\Install-ClockPage.ps1 -GoldenTempleWebp "C:\path\to\temple.webp"`. PhoneBox embeds the file in the clock page for offline display.

## Control the laptop

![Laptop Controls preview with twelve illustrated shortcuts in two rows](assets/laptop-controls-preview.png)

**Desktops & Mouse** requires Control Deck. Slide on the trackpad to move, tap to click, hold and move to drag, or scroll with two fingers or the right edge. Tap with two fingers to right-click.

The first group has Copy, Paste, Select all, Undo and Redo. Tap **Desks** for virtual desktops, Task View and Media, then **Edit** to return. The second has left, right, double and middle clicks plus Back. Tap **More** for app switching, Enter, Escape, Forward and Laptop Controls. **Mouse** restores the click buttons.

The installer enables PhoneBox mouse input and builds [MouseClick.cs](MouseClick.cs) with the Windows .NET Framework compiler. The local helper runs once per click and exits. Copy and Paste use the Windows clipboard through Ctrl+C and Ctrl+V.

The Control Deck installer uses Node.js 18+ to switch between two native widget layouts on **Audio & Media**. It installs the layouts and `Switch-AudioTab.cjs` in the local dashboard folder. Changing tabs updates the shared page for all connected phones and can briefly reload the dashboard. On **Audio**, **Microphone** toggles the default input and displays its mute state. **Volume** follows the default playback output. Switch to headphones or another device from **Audio output** when Windows lists it.

On **Playback**, control the active player, adjust individual audio sessions in **App mixer**, or open Windows **Sound settings**. Swipe to **Laptop Controls** for Windows shortcuts. Tap **Lock PC**, then **Confirm lock**, to lock the laptop. [PhoneBox Control Deck](https://github.com/ersinkoc/phonebox/blob/v0.10.20/docs/CONTROL-DECK.md)

**Laptop Controls** keeps twelve shortcuts in a single landscape grid. All twelve icons come from one local SVG embedded by the installer. **Settings** opens Windows Settings. **Screenshot** uses Win + PrtSc to save a full-screen capture on Windows. **Reset Display** sends Win + Ctrl + Shift + B after confirmation. [Windows keyboard shortcuts](https://support.microsoft.com/en-us/accessibility/windows/keyboard-shortcuts-in-windows) · [Microsoft display recovery guide](https://support.microsoft.com/en-us/windows/hardware/display-graphics/troubleshooting-blank-screens-in-windows)

**Close Apps** asks for a second tap, then requests a normal close for eligible visible app windows in the current session. PhoneBox and Windows shell components stay available. Apps may show their own save prompts, and Windows can block close requests to elevated windows. [How Windows closes app windows](https://learn.microsoft.com/en-us/windows/win32/winmsg/wm-close)

**AI & Apps** sits after **Laptop Controls**. **Daily** puts Codex, ChatGPT Web, Terminal, Gemini, Grok, and Qwen on the left. **More apps** holds the other shortcuts. Tap a tile to open the app or website in Windows. Use **Edit** and **Save** to show or hide tiles. PhoneBox stores that selection on the laptop and embeds the graphics locally. [Lobe Icons license](assets/launcher/lobe-icons-LICENSE.txt) · [Devicon license](assets/launcher/devicon-LICENSE.txt)

**Web Hub** sits after **AI & Apps**. Either launcher installer option, `Websites` or `Projects`, installs both tabs. Select **Websites** to open the browser grid. Its thirteen tiles open websites in the Windows browser using its existing sign-ins. **Edit** and **Save** apply to this screen's shortcuts independently. The tile icons are bundled as local SVGs. [SVG Logos](https://iconify.design/docs/icons/icon-sets/logos/) · [Outlook icon license](assets/websites/vscode-icons-LICENSE.txt)

The **Projects** tab uses an illustrated icon for each shortcut. The main sites show their domains, and the additional project tiles show either a custom domain or a Vercel label.

## Approve Codex requests from the phone

Run `pwsh -NoProfile -File .\Install-Notifications.ps1 -EnableCodexApprovals`, then open a new Codex chat and review the PhoneBox `PermissionRequest` hook under **Settings → Hooks** or `/hooks` in the CLI. The connected phone shows **Allow** and **Deny** for supported requests. Codex falls back to its normal prompt if the phone is unavailable or the request expires. [PhoneBox permission prompt guide](https://github.com/ersinkoc/phonebox/blob/main/docs/GUIDE.md#ai-agent-permission-prompts)

The Windows notification bridge uses Windows notification access and starts at sign-in. The inbox mirrors new toast text. **Clear** clears the phone's inbox. Actions on other Windows apps and the original notifications stay in Windows.

## Focus Timer

Run [Install-FocusTimer.ps1](Install-FocusTimer.ps1) to replace the original Today page in place. The installer backs up its layout under `%LOCALAPPDATA%\PhoneBox\dashboard` and leaves Outlook and the checklist data alone. If the page is absent, the installer adds a new screen.

Choose **25 min** for a focus session and **5 min** for a break. You start each session yourself. The other presets are **45 min**, **1 hr**, and **90 min**. Tap **Custom** to set a duration from one second to 23 hours, 59 minutes and 59 seconds. Hold a plus or minus button to advance quickly. Pause a running session to change its length. Reset returns to the selected duration.

The photo changes every 15 seconds while this screen is visible. Each of the Five Takhts has one photo. Tap its thumbnail to jump to it. The Golden Temple clock tower appears once per rotation as a separate background. Use the small pause button on the photo to hold the current view independently of the countdown. The slideshow resumes when the screen reloads. The bell enables a short completion chime, muted by default. Keep the page open for sound. The timer saves its deadline, last manually selected Takht and sound preference to the local agent.

The installer embeds all six photos for offline use. The timer frames each photo to fit the available space in portrait and landscape.

## Add Services

- For **Services**, add a PhoneBox **Website status** widget with the URLs you want to check. Add a **Command** widget for [Get-VercelProductionStatus.ps1](examples/Get-VercelProductionStatus.ps1) using its absolute path, your Vercel project IDs, and a team ID if the projects belong to a team. The helper expects an installed, signed-in Vercel CLI and only lists deployments. [Vercel CLI API command](https://vercel.com/docs/cli/api)
- For **weather and controls**, add PhoneBox's native Weather widget to any page. Add the laptop shortcuts you want available on the connected phone. [PhoneBox widgets and controls](https://github.com/ersinkoc/phonebox/blob/main/docs/GUIDE.md)

Enter this command in the deployment widget using your own path and IDs. A 10-minute refresh is enough for a desk display.

```powershell
& 'C:\path\to\android-windows-control-plane\examples\Get-VercelProductionStatus.ps1' -ProjectId 'prj_first','prj_second' -TeamId 'team_example'
```

## Keep the panel on

Enable PhoneBox's **Keep awake** and **Open on connect** options in either orientation. For steady brightness, choose a manual brightness level on Android, turn off PhoneBox's automatic brightness and Night mode, and set **Idle dim** to `0`. Use PhoneBox's Windows startup option or start the agent at Windows sign-in. [PhoneBox display and startup guide](https://github.com/ersinkoc/phonebox/blob/main/docs/GUIDE.md)

## Data and credits

- Focus Timer uses [Akal Takht Sahib at night](https://commons.wikimedia.org/wiki/File:2017_illuminated_Akal_Takht_west_side_entrance_Golden_temple_Amritsar.jpg) by Ms Sarah Welch, via Wikimedia Commons under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The app frames the 960-pixel preview to fit the screen. The other five photos are from the project owner's selections.
- The usage collector reads Claude Code message usage from `~/.claude/projects` and sends only aggregate token counts and the sample time to the local agent for the fallback display. It refreshes at sign-in and every 15 minutes. The Codex collector keeps two days of quota samples on the laptop. Its daily budget estimates how much allowance can be used per day until the next reset. The public feed refreshes at sign-in and every 15 minutes. A reset announcement may apply only to the accounts and limits named in the notice. [NextReset dataset](https://nextreset.org/developers/#dataset-codex) · [OpenAI Codex reset guide](https://help.openai.com/en/articles/20001498-how-resets-work-in-codex)
- The GitHub collector refreshes at sign-in and hourly using public data. The contribution calendar includes multiple kinds of activity. The commit chart uses indexed default-branch commits by author date in UTC. [Profile contributions](https://docs.github.com/en/account-and-profile/reference/profile-contributions-reference) · [Commit search](https://docs.github.com/en/search-github/searching-on-github/searching-commits)
- Geist is bundled for offline rendering under the [SIL Open Font License](assets/geist-OFL.txt).
- The bundled clock photos are by Raavimohantydelhi and Tim Sheerman-Chase. [Golden Temple original and CC BY-SA 4.0 license](https://commons.wikimedia.org/wiki/File:Harmandir_Sahib_Glowing_Golden_Temple.jpg) · [Sydney Opera House original and CC BY 2.0 license](https://commons.wikimedia.org/wiki/File:Sydney_Opera_House,_Bennelong_Point,_Sydney,_NSW,_Australia_-_2006.jpg)
