// Run after the dashboard theme installers, with the local PhoneBox agent running.
const fs = require("node:fs");
const path = require("node:path");
const { randomUUID } = require("node:crypto");

const api = "http://127.0.0.1:8765/api/settings";
const readStyle = file => fs.readFileSync(path.join(__dirname, file), "utf8");
const sharedCss = readStyle("performance.css");
const themes = { lite: readStyle("lite.css"), glass: readStyle("glass-performance.css") };
const navigationChanges = { pageAnimation: "slide" };
const shadowChanges = { noShadows: true };
const pageChanges = { pagePadding: 6 };
const padChanges = { padding: 8 };

function desktopParts(settings) {
  const page = settings.pages.find(page => page.id === "laptop-desktop-mouse");
  const trackpad = page?.widgets.find(widget => widget.id === "desktop-mouse" && widget.type === "trackpad");
  return { page: page?.appearance, trackpad: trackpad?.appearance };
}

function takeFields(object, changes) {
  if (object) return Object.fromEntries(Object.keys(changes).map(key => [key, object[key]]));
}

function snapshot(settings) {
  const { page, trackpad } = desktopParts(settings);
  return {
    display: takeFields(settings.display, { ...navigationChanges, ...shadowChanges }),
    page: takeFields(page, pageChanges),
    trackpad: takeFields(trackpad, padChanges),
  };
}

function setFields(object, changes, enabled, before) {
  if (!object) return;
  for (const [key, value] of Object.entries(changes)) {
    if (enabled) {
      object[key] = value;
    } else if (before && object[key] === value) {
      // An absent key lets PhoneBox use its default. Keep later user edits.
      if (Object.hasOwn(before, key)) object[key] = before[key];
      else delete object[key];
    }
  }
}

function apply(settings, tabs, mode, before) {
  const enabled = mode !== "off";
  const layer = `<!--pb-lite-start--><style data-pb-mode="${mode}">${sharedCss}\n${themes[mode]}</style><!--pb-lite-end-->`;
  const groups = [...settings.pages.map(page => page.widgets), ...Object.values(tabs)];
  let styled = 0;
  for (const widget of groups.flat()) {
    if (widget?.type !== "html" || typeof widget.options?.html !== "string") continue;
    const html = widget.options.html;
    const original = html.replace(/<!--pb-lite-start-->[\s\S]*?<!--pb-lite-end-->/g, "");
    if (enabled && (html.includes("<!--pb-start-->") || widget.id === "pb-page-grid") && /<\/body>/i.test(original)) {
      widget.options.html = original.replace(/<\/body>/i, end => layer + end);
      styled++;
    } else {
      widget.options.html = original;
    }
  }
  if (enabled && !styled) throw new Error("Install the Glass dashboard before applying the performance settings.");

  const { page, trackpad } = desktopParts(settings);
  setFields(settings.display, navigationChanges, enabled, before?.display);
  setFields(settings.display, shadowChanges, mode === "lite", before?.display);
  setFields(page, pageChanges, enabled, before?.page);
  setFields(trackpad, padChanges, enabled, before?.trackpad);
  return styled;
}

function readOptional(file) {
  try {
    return fs.readFileSync(file, "utf8");
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
}

function replaceFile(file, text) {
  const temp = `${file}.${randomUUID()}.tmp`;
  try {
    fs.writeFileSync(temp, text, { flag: "wx" });
    fs.renameSync(temp, file);
  } finally {
    fs.rmSync(temp, { force: true });
  }
}

async function install(args) {
  if (args.length > 1 || (args.length === 1 && !["--glass", "--off"].includes(args[0]))) {
    throw new Error("Usage: node Install-Lite.cjs [--glass | --off]");
  }
  const mode = args[0]?.slice(2) ?? "lite";
  const enabled = mode !== "off";
  const dir = path.join(process.env.LOCALAPPDATA, "PhoneBox", "dashboard");
  const settingsResponse = await fetch(api, { signal: AbortSignal.timeout(8000) });
  const version = settingsResponse.headers.get("X-Config-Version");
  if (!settingsResponse.ok || !version) throw new Error("PhoneBox did not return versioned settings.");
  const settings = await settingsResponse.json();
  const tabsFile = path.join(dir, "audio-tabs.json");
  const restoreFile = path.join(dir, "lite-restore.json");
  const originalTabs = readOptional(tabsFile);
  const tabs = originalTabs ? JSON.parse(originalTabs.replace(/^\uFEFF/, "")) : {};
  const saved = readOptional(restoreFile);
  const before = saved ? JSON.parse(saved) : snapshot(settings);
  const count = apply(settings, tabs, mode, saved ? before : undefined);
  const updatedTabs = originalTabs && JSON.stringify(tabs);

  // Switch-AudioTab reads its saved layouts, so update them along with the live layout.
  if (enabled && !saved) fs.writeFileSync(restoreFile, JSON.stringify(before), { flag: "wx" });
  if (originalTabs) replaceFile(tabsFile, updatedTabs);
  const result = await fetch(api, {
    method: "PUT",
    headers: { "Content-Type": "application/json", "X-Config-Version": version },
    body: JSON.stringify(settings),
    signal: AbortSignal.timeout(20000),
  });
  if (!result.ok) {
    if (originalTabs && readOptional(tabsFile) === updatedTabs) replaceFile(tabsFile, originalTabs);
    if (enabled && !saved) fs.rmSync(restoreFile, { force: true });
    throw new Error(`PhoneBox rejected the settings update (${result.status}).`);
  }
  if (!enabled) fs.rmSync(restoreFile, { force: true });
  const labels = { glass: "Glass with performance settings", lite: "Lite mode" };
  console.log(enabled ? `${labels[mode]} applied to ${count} widget layouts.` : "Dashboard performance settings removed.");
}

if (require.main === module) {
  install(process.argv.slice(2)).catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = { apply, snapshot };
