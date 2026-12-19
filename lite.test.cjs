const { test } = require("node:test");
const assert = require("node:assert/strict");
const { apply, snapshot } = require("./Install-Lite.cjs");

const widget = (id, content) => ({ id, type: "html", options: { html: `<body>${content}</body>` } });
const glass = "<!--pb-start-->Glass<!--pb-end-->";
const local = "<!--skyfall-start-->Local shortcut<!--skyfall-end-->";

test("Lite mode updates both audio tabs and preserves locally added widgets and shortcuts", () => {
  const settings = {
    display: { pageAnimation: "fade", noShadows: false },
    pages: [
      { id: "device-health", widgets: [widget("device-health-panel", glass + local)] },
      { id: "pb-all-pages", widgets: [widget("pb-page-grid", local)] },
      { id: "unrelated", widgets: [widget("plain", "Other content")] },
      { id: "laptop-desktop-mouse", appearance: { pagePadding: 10 }, widgets: [
        widget("desktop-switcher", glass),
        { id: "desktop-mouse", type: "trackpad", upright: { x: 0, y: 0, w: 6, h: 9 }, appearance: {} },
      ] },
    ],
  };
  const tabs = { audio: [widget("audio-header", glass)], media: [widget("media-header", glass)] };
  const original = structuredClone({ settings, tabs });
  const before = JSON.parse(JSON.stringify(snapshot(settings)));

  assert.equal(apply(settings, tabs, true), 5);
  const enabled = structuredClone({ settings, tabs });
  apply(settings, tabs, true, before);
  assert.deepEqual({ settings, tabs }, enabled);

  assert.match(settings.pages[0].widgets[0].options.html, /Local shortcut/);
  assert.match(settings.pages[1].widgets[0].options.html, /pb-lite-start/);
  assert.deepEqual(settings.pages[2], original.settings.pages[2]);
  assert.match(tabs.audio[0].options.html, /pb-lite-start/);
  assert.match(tabs.media[0].options.html, /pb-lite-start/);
  assert.equal(settings.pages[3].appearance.pagePadding, 6);
  assert.equal(settings.pages[3].widgets[1].appearance.padding, 8);
  assert.equal(settings.pages[3].widgets[1].upright.h, 9);
  assert.equal(settings.display.pageAnimation, "slide");

  // An edit made after enabling Lite mode stays in effect after disabling it.
  settings.display.pageAnimation = "zoom";
  original.settings.display.pageAnimation = "zoom";
  apply(settings, tabs, false, before);
  assert.deepEqual({ settings, tabs }, original);
});

test("Lite mode requires the Glass dashboard", () => {
  const settings = { display: { pageAnimation: "fade" }, pages: [] };
  assert.throws(() => apply(settings, {}, true), /Install the Glass dashboard/);
  assert.equal(settings.display.pageAnimation, "fade");
});
