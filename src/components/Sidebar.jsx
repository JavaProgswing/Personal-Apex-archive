import React, { useEffect, useState } from "react";
import api from "../lib/api.js";

// Crisp stroke icons (24-grid, currentColor) — consistent weight, no emoji,
// no system-font dependency. Sized by .nav-icon svg in CSS.
function Icon({ children }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

const ICONS = {
  today: (
    <Icon>
      <rect x="3" y="3" width="7.5" height="9" rx="1.6" />
      <rect x="13.5" y="3" width="7.5" height="5.5" rx="1.6" />
      <rect x="13.5" y="12" width="7.5" height="9" rx="1.6" />
      <rect x="3" y="15.5" width="7.5" height="5.5" rx="1.6" />
    </Icon>
  ),
  plan: (
    <Icon>
      <rect x="3" y="5" width="18" height="16" rx="2.2" />
      <path d="M8 3v4M16 3v4M3 10h18" />
      <path d="M9 15.5h5.5M12.2 13l2.6 2.5-2.6 2.5" />
    </Icon>
  ),
  journal: (
    <Icon>
      <path d="M5 4.5h10.5A3.5 3.5 0 0 1 19 8v12H8.5A3.5 3.5 0 0 1 5 16.5z" />
      <path d="M8.5 8h7M8.5 12h7M8.5 16h4" />
    </Icon>
  ),
  insights: (
    <Icon>
      <path d="M4 19V9M10 19V5M16 19v-7M22 19V3" />
      <path d="M2.5 19.5h20" />
    </Icon>
  ),
  network: (
    <Icon>
      <circle cx="9.5" cy="8.5" r="3.4" />
      <path d="M3.5 20c.6-3.4 3-5.2 6-5.2s5.4 1.8 6 5.2" />
      <path d="M16 5.6a3.4 3.4 0 0 1 0 5.8M18.6 14.9c1.3.9 2.2 2.3 2.5 4.1" />
    </Icon>
  ),
  practice: (
    <Icon>
      <path d="m8.5 7-5 5 5 5M15.5 7l5 5-5 5M13.5 4l-3 16" />
    </Icon>
  ),
  settings: (
    <Icon>
      <path d="M4 7h9M17.5 7H20M4 17h4M12.5 17H20" />
      <circle cx="15" cy="7" r="2.4" />
      <circle cx="10" cy="17" r="2.4" />
    </Icon>
  ),
};

export default function Sidebar({ current, onChange, pages, onPalette }) {
  // Collapsed state persists across reboots via settings.ui.sidebar.
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  useEffect(() => {
    let mounted = true;
    api.settings?.get?.("ui.sidebar")?.then((v) => {
      if (mounted) setCollapsed(v === "collapsed");
    }).catch(() => {});
    return () => { mounted = false; };
  }, []);
  function toggle() {
    const next = !collapsed;
    setCollapsed(next);
    try { api.settings?.set?.("ui.sidebar", next ? "collapsed" : "expanded"); } catch {}
    // Re-apply on document so layout CSS can react.
    document.documentElement.dataset.sidebar = next ? "collapsed" : "expanded";
  }
  useEffect(() => {
    document.documentElement.dataset.sidebar = collapsed ? "collapsed" : "expanded";
  }, [collapsed]);

  useEffect(() => {
    setMobileMoreOpen(false);
  }, [current]);

  const mobilePrimary = ["today", "plan", "journal", "insights"];
  const mobileSecondary = ["network", "practice", "settings"];

  function navButton(key, compact = false) {
    const page = pages[key];
    if (!page) return null;
    const active = current === key;
    return (
      <button
        type="button"
        key={key}
        className={"nav-item" + (active ? " active" : "") + (compact ? " mobile-item" : "")}
        onClick={() => onChange(key)}
        title={page.label}
        aria-current={active ? "page" : undefined}
      >
        <span className="nav-icon" aria-hidden>{ICONS[key] || "•"}</span>
        <span className="nav-label">{page.label}</span>
      </button>
    );
  }

  return (
    <aside className={"sidebar" + (collapsed ? " collapsed" : "")}>
      <div className="brand" title={collapsed ? "APEX - click to expand" : ""}>
        {!collapsed && <span className="brand-text">APEX</span>}
        <button
          type="button"
          className="sidebar-collapse"
          onClick={toggle}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          title={collapsed ? "Expand" : "Collapse"}
        >
          {collapsed ? "›" : "‹"}
        </button>
      </div>
      <nav className="nav-list desktop-nav-list" aria-label="Primary navigation">
        {Object.keys(pages).map((key) => navButton(key))}
      </nav>
      <nav className="mobile-nav-list" aria-label="Primary navigation">
        {mobilePrimary.map((key) => navButton(key, true))}
        <button
          type="button"
          className={"nav-item mobile-item" + (mobileSecondary.includes(current) ? " active" : "")}
          onClick={() => setMobileMoreOpen(true)}
          aria-expanded={mobileMoreOpen}
          aria-controls="mobile-more-menu"
        >
          <span className="nav-icon mobile-more-icon" aria-hidden>•••</span>
          <span className="nav-label">More</span>
        </button>
      </nav>
      <div className="sidebar-quick-wrap">
        <button
          type="button"
          className="nav-item nav-item-cmd"
          onClick={() => {
            setMobileMoreOpen(false);
            onPalette();
          }}
          title="Quick actions"
          aria-label="Open quick actions"
        >
          <span className="nav-icon" aria-hidden>+</span>
          <span className="nav-label">Quick actions</span>
        </button>
      </div>
      {mobileMoreOpen && (
        <div
          className="mobile-more-scrim"
          onClick={(event) => {
            if (event.target === event.currentTarget) setMobileMoreOpen(false);
          }}
        >
          <div
            className="mobile-more-menu"
            id="mobile-more-menu"
            role="dialog"
            aria-modal="true"
            aria-label="More destinations"
          >
            <div className="mobile-more-head">
              <div>
                <small>APEX</small>
                <strong>More</strong>
              </div>
              <button
                type="button"
                className="ghost"
                onClick={() => setMobileMoreOpen(false)}
                aria-label="Close more destinations"
              >
                Close
              </button>
            </div>
            <div className="mobile-more-links">
              {mobileSecondary.map((key) => navButton(key, true))}
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}
