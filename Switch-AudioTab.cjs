// Native PhoneBox audio controls need a real page widget, outside the HTML sandbox.
const api = "http://127.0.0.1:8765/api";
const pageId = "laptop-control-deck";
const tab = process.argv[2];

async function request(path, options) {
  const response = await fetch(api + path, { ...options, signal: AbortSignal.timeout(6000) });
  if (!response.ok) throw new Error(path + " returned " + response.status);
  return response;
}

async function switchTab() {
  if (!["audio", "media"].includes(tab)) throw new Error("Unknown tab");
  const layouts = require("./audio-tabs.json");
  const response = await request("/settings");
  const version = response.headers.get("X-Config-Version");
  const settings = await response.json();
  const page = settings.pages.find(item => item.id === pageId);
  const matches = widgets => widgets.length === page?.widgets.length &&
    widgets.every(w => page.widgets.some(current => current.id === w.id && current.type === w.type));
  if (!version || !Object.values(layouts).some(matches)) throw new Error("Unexpected audio layout");
  if (!matches(layouts[tab])) {
    page.widgets = layouts[tab];
    await request("/settings", {
      method:"PUT", headers:{"Content-Type":"application/json", "X-Config-Version":version},
      body: JSON.stringify(settings)
    });
  }
  await request("/goto/" + pageId + "?countdown=0", { method:"POST" });
}
switchTab().catch(error => { console.error(error.message); process.exitCode = 1; });
