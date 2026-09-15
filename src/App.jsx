import React, { useEffect, useState } from "react";
import Sidebar from "./components/Sidebar.jsx";
import CommandPalette from "./components/CommandPalette.jsx";
import QuickCaptureModal from "./components/QuickCaptureModal.jsx";
import PageErrorBoundary from "./components/PageErrorBoundary.jsx";
import Dashboard from "./components/pages/Dashboard.jsx";
import Plan from "./components/pages/Plan.jsx";
import Journal from "./components/pages/Journal.jsx";
import Insights from "./components/pages/Insights.jsx";
import People from "./components/pages/People.jsx";
import Practice from "./components/pages/Practice.jsx";
import Settings from "./components/pages/Settings.jsx";
import Spotify from "./components/pages/Spotify.jsx";
import api from "./lib/api.js";
import useRecallRecorder from "./hooks/useRecallRecorder.js";

// Planner is retired - merged into Dashboard (Today's plan card + Ask Apex drawer).
// Timetable is retired - replaced by Upcoming (schedule + college tasks).
// Interests are merged into Tasks via a `kind` filter.
const PAGES = {
  today:     { label: "Today",     Comp: Dashboard },
  plan:      { label: "Plan",      Comp: Plan },
  journal:   { label: "Journal",   Comp: Journal },
  insights:  { label: "Insights",  Comp: Insights },
  network:   { label: "Network",   Comp: People },
  practice:  { label: "Practice",  Comp: Practice },
  settings:  { label: "Settings",  Comp: Settings },
  "plan-schedule": { label: "Plan", Comp: Plan, hidden: true },
  music:      { label: "Music",     Comp: Spotify, hidden: true },
};

const NAV_PAGES = Object.fromEntries(
  Object.entries(PAGES).filter(([, value]) => !value.hidden),
);

const LEGACY_ROUTES = {
  dashboard: "today",
  tasks: "plan",
  upcoming: "plan-schedule",
  schedule: "plan-schedule",
  habits: "plan",
  brain: "plan",
  people: "network",
  activity: "insights",
  wellbeing: "insights",
  cp: "practice",
  apex: "today",
  spotify: "music",
};

function normalizeRoute(route) {
  const next = LEGACY_ROUTES[route] || route;
  return PAGES[next] ? next : "today";
}

export default function App() {
  // App-root recorder: streams loopback audio to main while a Recall session
  // with audio is armed (no-op otherwise).
  useRecallRecorder();
  const [page, setPage] = useState(() => {
    try {
      const saved = window.localStorage.getItem("apex.lastPage");
      return normalizeRoute(saved);
    } catch {
      return "today";
    }
  });
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [closeRequest, setCloseRequest] = useState(null);
  const [routineNudge, setRoutineNudge] = useState(null);

  function navigate(route) {
    setPage(normalizeRoute(route));
  }

  // Hydrate the theme on mount. Default = "dark". Stored in settings as
  // `ui.theme`; applied via a data attr on <html> so the CSS theme blocks
  // pick it up. Settings → Appearance writes to the same key. We also
  // re-apply any custom accent override (`ui.customAccent`), high-contrast
  // mode (`ui.contrast`), and per-token colour overrides (`ui.customColors`).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        // One base theme, two modes (2026-07-02): dark / light. Any stored
        // key from the old multi-theme catalog maps onto the nearest mode
        // and the fix is persisted.
        const KNOWN = ["dark", "light"];
        const LIGHT_LEGACY = ["paper", "solarized-light", "latte", "default-light", "light"];
        let t = (await api.settings?.get?.("ui.theme")) || "dark";
        if (!KNOWN.includes(t)) {
          t = LIGHT_LEGACY.includes(t) ? "light" : "dark";
          try { api.settings?.set?.("ui.theme", t); } catch { /* keep going */ }
        }
        if (!cancelled) document.documentElement.dataset.theme = t;

        const accent = await api.settings?.get?.("ui.customAccent");
        if (!cancelled && accent) {
          document.documentElement.style.setProperty("--accent", accent);
          document.documentElement.style.setProperty("--accent-soft", accent + "33");
          document.documentElement.style.setProperty("--accent-strong", accent);
        }

        const contrast = await api.settings?.get?.("ui.contrast");
        if (!cancelled && contrast === "high") {
          document.documentElement.dataset.contrast = "high";
        }

        const customColorsJson = await api.settings?.get?.("ui.customColors");
        if (!cancelled && customColorsJson) {
          try {
            const obj = JSON.parse(customColorsJson) || {};
            for (const [k, v] of Object.entries(obj)) {
              if (typeof v === "string" && v.trim()) {
                document.documentElement.style.setProperty(k, v);
              }
            }
            // Re-derive accent siblings if accent was overridden.
            if (obj["--accent"]) {
              document.documentElement.style.setProperty("--accent-soft", obj["--accent"] + "33");
              document.documentElement.style.setProperty("--accent-strong", obj["--accent"]);
            }
          } catch { /* invalid json - ignore */ }
        }
      } catch {
        document.documentElement.dataset.theme = "dark";
      }
    })();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      const mod = e.ctrlKey || e.metaKey;
      // Cmd/Ctrl+K still opens Quick Actions - that's the one shortcut
      // users actually muscle-memorise. Ctrl+1..5 page jumps and
      // Cmd+Shift+N quick capture were removed; they cluttered the UI
      // labels for almost no real-world usage.
      if (mod && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
      if (e.key === "Escape") {
        if (closeRequest) setCloseRequest(null);
        else if (quickOpen) setQuickOpen(false);
        else if (paletteOpen) setPaletteOpen(false);
        else if (routineNudge) setRoutineNudge(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [closeRequest, quickOpen, paletteOpen, routineNudge]);

  // Keep the user's place between restarts and expose a useful window title.
  useEffect(() => {
    try { window.localStorage.setItem("apex.lastPage", page); } catch { /* optional */ }
    document.title = `${PAGES[page].label} - Apex`;
  }, [page]);

  // Subscribe to the global Ctrl/Cmd+Shift+N shortcut from main.cjs so the
  // capture also opens when Apex isn't focused.
  useEffect(() => {
    if (!api?.shortcuts?.onQuickCapture) return;
    const off = api.shortcuts.onQuickCapture(() => setQuickOpen(true));
    return () => off?.();
  }, []);

  useEffect(() => {
    if (!api?.routine?.onCloseBlocked) return;
    const off = api.routine.onCloseBlocked((payload) => setCloseRequest(payload || {}));
    return () => off?.();
  }, []);

  useEffect(() => {
    if (!api?.routine?.onNudge) return;
    const off = api.routine.onNudge((payload) => setRoutineNudge(payload || null));
    return () => off?.();
  }, []);

  const Active = PAGES[page].Comp;

  return (
    <div className="app">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <Sidebar
        current={page === "plan-schedule" ? "plan" : page}
        onChange={navigate}
        pages={NAV_PAGES}
        onPalette={() => setPaletteOpen(true)}
      />
      <main className="main" id="main-content" tabIndex="-1">
        <div className="sr-only" role="status" aria-live="polite">
          {PAGES[page].label} page
        </div>
        <PageErrorBoundary
          key={page}
          label={PAGES[page].label}
          onNavigate={navigate}
        >
          <Active go={navigate} route={page} />
        </PageErrorBoundary>
      </main>
      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onNavigate={navigate}
      />
      <QuickCaptureModal
        open={quickOpen}
        onClose={() => setQuickOpen(false)}
        onCreated={() => setQuickOpen(false)}
      />
      {closeRequest && (
        <CloseReasonModal
          request={closeRequest}
          onClose={() => setCloseRequest(null)}
        />
      )}
      {routineNudge && (
        <RoutineNudgeToast
          nudge={routineNudge}
          onClose={() => setRoutineNudge(null)}
        />
      )}
    </div>
  );
}

function RoutineNudgeToast({ nudge, onClose }) {
  const [busy, setBusy] = useState(false);
  async function markDone() {
    setBusy(true);
    try {
      await api.routine?.dismissNudge?.(nudge.key);
      onClose?.();
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="routine-toast" role="status" aria-live="polite">
      <div>
        <strong>{nudge.title || "Routine reminder"}</strong>
        <small className="muted">{nudge.body || "Mark this done or hide this reminder."}</small>
      </div>
      <div className="row" style={{ gap: 6, flexShrink: 0 }}>
        <button className="primary small" onClick={markDone} disabled={busy}>
          {busy ? "Saving..." : "Already done"}
        </button>
        <button className="ghost xsmall" onClick={onClose} aria-label="Dismiss routine reminder">
          x
        </button>
      </div>
    </div>
  );
}

const CLOSE_REASON_PRESETS = [
  { category: "done-for-day", label: "Done", text: "Finished work for now" },
  { category: "break", label: "Break", text: "Taking an intentional break" },
  { category: "sleep", label: "Sleep", text: "Going to sleep" },
  { category: "switch-device", label: "Phone", text: "Continuing on another device" },
  { category: "maintenance", label: "System", text: "Restarting or fixing the app/system" },
  { category: "distraction-risk", label: "Avoid", text: "Closing to avoid distraction" },
];

function CloseReasonModal({ request, onClose }) {
  const foreground = request?.foreground || request?.payload?.foreground || null;
  const workContext = request?.workContext || request?.payload?.workContext || null;
  const activeWork = workContext?.activeZen || workContext?.activeTimer || null;
  const [category, setCategory] = useState(() => suggestedCloseCategory(foreground));
  const [reason, setReason] = useState(() => {
    const preset = CLOSE_REASON_PRESETS.find((p) => p.category === suggestedCloseCategory(foreground));
    return preset?.text || "";
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);

  async function submit() {
    const clean = reason.trim();
    if (clean.length < 3) {
      setErr("Add a short reason first.");
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      const res = await api.routine.approveCloseReason({
        reason: clean,
        category,
        source: request?.source || "window-close",
      });
      if (!res?.ok) {
        setErr(res?.error || "Could not approve close.");
        setBusy(false);
        return;
      }
      onClose?.();
    } catch (e) {
      setErr(e?.message || "Could not approve close.");
      setBusy(false);
    }
  }

  return (
    <div className="modal-scrim close-reason-scrim">
      <div
        className="modal close-reason-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="close-reason-title"
        style={{ maxWidth: 520 }}
      >
        <div className="row between" style={{ alignItems: "flex-start" }}>
          <div>
            <h3 id="close-reason-title" style={{ margin: 0 }}>Before Apex closes</h3>
            <small className="muted">
              {activeWork
                ? "A focus block is running. Save the reason so today's log stays honest."
                : "Stored in today's log so the day summary knows why you left."}
            </small>
          </div>
          <button className="ghost" onClick={onClose}>Stay open</button>
        </div>

        {activeWork && (
          <div className="close-reason-foreground">
            <small className="muted">
              {workContext?.activeZen ? "Active Zen" : "Active timer"}
            </small>
            <strong>{activeWork.title || "Focus block"}</strong>
            {workContext?.activeTimer?.description && (
              <span className="muted">{workContext.activeTimer.description}</span>
            )}
          </div>
        )}

        {foreground?.app && (
          <div className="close-reason-foreground">
            <small className="muted">Foreground</small>
            <strong>{foreground.app}</strong>
            {foreground.title && <span className="muted">{foreground.title}</span>}
          </div>
        )}

        <div className="close-reason-presets">
          {CLOSE_REASON_PRESETS.map((p) => (
            <button
              key={p.category}
              type="button"
              className={category === p.category ? "active" : ""}
              onClick={() => {
                setCategory(p.category);
                setReason((cur) => cur.trim() ? cur : p.text);
              }}
            >
              {p.label}
            </button>
          ))}
        </div>

        <textarea
          rows={3}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="e.g. Done with DBMS notes; closing before I drift into YouTube"
          autoFocus
        />
        {err && <div className="error" style={{ marginTop: 6 }}>{err}</div>}
        <div className="row between" style={{ marginTop: 12, gap: 8 }}>
          <small className="muted">Close will be allowed for about 90 seconds.</small>
          <button className="primary" onClick={submit} disabled={busy || reason.trim().length < 3}>
            {busy ? "Saving..." : "Save reason and close"}
          </button>
        </div>
      </div>
    </div>
  );
}

function suggestedCloseCategory(foreground) {
  if (foreground?.category === "distraction") return "distraction-risk";
  const now = new Date();
  if (now.getHours() >= 22 || now.getHours() < 5) return "sleep";
  return "done-for-day";
}
