const agent = "http://127.0.0.1:8765";
const tracker = agent + "/api/push/codex-usage-tracker";
const source = "https://nextreset.org/api/v1/events.json";
const hour = 3_600_000;
const day = 24 * hour;

async function request(url, options) {
  const response = await fetch(url, { signal: AbortSignal.timeout(8_000), ...options });
  if (url === tracker && !options && response.status === 404) return null;
  if (!response.ok) throw new Error(`HTTP ${response.status} from ${new URL(url).host}`);
  return response;
}

function globalResets(dataset, now) {
  const dataAsOf = Date.parse(dataset.dataAsOf);
  if (dataset.schemaVersion !== "1.0" || !Number.isFinite(dataAsOf) || !Array.isArray(dataset.events)) {
    throw new Error("NextReset returned an unsupported dataset");
  }
  const revisions = new Map();
  for (const event of dataset.events) {
    if (event.resetType !== "automatic_global" || !event.eventId || !Number.isSafeInteger(event.revision)) continue;
    if (event.revision > (revisions.get(event.eventId)?.revision ?? -1)) revisions.set(event.eventId, event);
  }
  const underway = new Set(["rolling_out", "rollout", "rollout_started"]);
  const pending = [];
  const confirmed = [];
  for (const event of revisions.values()) {
    const { eventId, revision, sourceUrl, lifecycle, verificationStatus } = event;
    if (verificationStatus !== "primary_verified" || !/^https:\/\//.test(sourceUrl ?? "")) continue;
    const evidence = event.evidence?.find((item) => item.sourceUrl === sourceUrl &&
      item.tier === "primary" && item.verificationStatus === "primary_verified");
    if (!evidence) continue;
    const record = {
      eventId, revision, sourceUrl, lifecycle, verificationStatus,
      plans: Array.isArray(event.affectedPlans) ? event.affectedPlans : [],
    };
    const confirmedAt = Date.parse(event.confirmedAt);
    if (lifecycle === "confirmed" && evidence.role === "confirmation" && confirmedAt <= now) {
      confirmed.push({ ...record, confirmedAt });
    }
    const announcementAt = Date.parse(event.announcementAt) || Date.parse(evidence.publishedAt);
    if ((lifecycle === "announced" || underway.has(lifecycle)) &&
        ["announcement", "rollout"].includes(evidence.role) && announcementAt <= now) {
      pending.push({
        ...record, announcementAt, rollingOut: underway.has(lifecycle),
        expectedAt: Date.parse(event.expectedAt) || null,
        targetDay: event.targetDay ?? null,
        targetWindow: event.targetWindowText ?? null,
      });
    }
  }
  return {
    dataAsOf, fetchedAt: now,
    latest: confirmed.sort((a, b) => b.confirmedAt - a.confirmedAt).slice(0, 10),
    upcoming: pending.sort((a, b) => b.announcementAt - a.announcementAt)[0] ?? null,
  };
}

// Only aggregate counts leave this process. Repeated streaming chunks share a message ID.
async function localClaude(now, root = require("node:path").join(require("node:os").homedir(), ".claude", "projects")) {
  const fs = require("node:fs");
  const path = require("node:path");
  const readline = require("node:readline");
  const messages = new Map();
  const fields = ["input_tokens", "output_tokens", "cache_creation_input_tokens", "cache_read_input_tokens"];
  const cutoff = now - 7 * day;
  async function visit(dir) {
    for (const entry of await fs.promises.readdir(dir, { withFileTypes: true })) {
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) { await visit(file); continue; }
      if (!entry.isFile() || !file.endsWith(".jsonl") || (await fs.promises.stat(file)).mtimeMs < cutoff) continue;
      const lines = readline.createInterface({ input: fs.createReadStream(file), crlfDelay: Infinity });
      for await (const line of lines) {
        if (!line.includes('"usage"')) continue;
        let row;
        try { row = JSON.parse(line); } catch { continue; }
        const msg = row?.message;
        if (row?.type !== "assistant" || !msg?.id || !msg.usage) continue;
        const at = Date.parse(row.timestamp);
        if (!(at >= cutoff && at <= now)) continue;
        const prev = messages.get(msg.id);
        const counts = fields.map((k,i) => Math.max(prev?.counts[i] ?? 0,
          Number.isSafeInteger(msg.usage[k]) ? msg.usage[k] : 0));
        messages.set(msg.id, { at: Math.max(at, prev?.at ?? 0), counts });
      }
    }
  }
  await visit(root);
  const totals = [1, 7].map(days => {
    const sum = [0,0,0,0];
    for (const {at, counts} of messages.values()) {
      if (at >= now - days * day) counts.forEach((n,i) => sum[i] += n);
    }
    return sum;
  });
  return { at: now, totals };
}

function quotaHistory(previous, providers, now, provider = "codex") {
  const recent = previous.filter(({ at }) => at >= now - 2 * day);
  const account = providers.find(({ id }) => id === provider);
  if (!account || account.error || !Number.isFinite(account.updatedAt) ||
      account.updatedAt < now - hour || recent.some(({ at }) => at === account.updatedAt)) return recent;
  const windows = (account.limits ?? [])
    .filter(({ percent, resetsAt }) => Number.isFinite(percent) && percent >= 0 && percent <= 100 && resetsAt > now)
    .map(({ label, percent, resetsAt, windowSec }) => ({ label, percent, resetsAt, windowSec }));
  if (windows.length) recent.push({ at: account.updatedAt, plan: account.plan, windows });
  return recent.slice(-192);
}

async function update() {
  const current = await request(tracker);
  const previous = current ? (await current.json()).data : {};
  const next = { globalResets: previous.globalResets, history: previous.history ?? [] };
  const now = Date.now();
  next.claudeHistory = previous.claudeHistory ?? [];
  try { next.claudeLocal = await localClaude(now); }
  catch { next.claudeLocal = previous.claudeLocal; }
  if (!next.globalResets?.fetchedAt || now - next.globalResets.fetchedAt >= 10 * 60_000) {
    try {
      const response = await request(source, {
        headers: { "User-Agent": "PhoneBox-Codex-Usage/1.0 (+https://github.com/PRABHMANNAT/android-windows-control-plane)", Accept: "application/json" },
      });
      next.globalResets = globalResets(await response.json(), now);
    } catch (error) {
      console.warn(error.message);
    }
  }
  try {
    const response = await request(agent + "/api/quotas");
    const providers = (await response.json()).providers ?? [];
    next.history = quotaHistory(next.history, providers, now);
    next.claudeHistory = quotaHistory(next.claudeHistory, providers, now, "claude");
  } catch (error) {
    console.warn(error.message);
  }
  if (JSON.stringify(next) !== JSON.stringify(previous)) {
    await request(tracker, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(next),
    });
  }
}

if (require.main === module) {
  update().catch((error) => { console.error(error.message); process.exitCode = 1; });
}
module.exports = { globalResets, quotaHistory, localClaude };
