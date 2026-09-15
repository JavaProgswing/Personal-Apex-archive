import React, { useEffect, useMemo, useState } from "react";
import api from "../../lib/api.js";
import {
  EmptyState,
  MetricCard,
  PageHeader,
  SectionHeading,
  SegmentedTabs,
} from "../ui/ProductUI.jsx";

const RANGES = [
  { key: "1", label: "Day" },
  { key: "7", label: "Week" },
  { key: "30", label: "Month" },
];

const CATEGORIES = [
  ["productive", "Focus", "var(--accent)"],
  ["neutral", "Neutral", "var(--text-3)"],
  ["leisure", "Leisure", "#9a82e8"],
  ["distraction", "Distracting", "#ef7d72"],
  ["mobile", "Mobile", "#5ca7e8"],
  ["rest", "Rest", "#69b989"],
];

function localIsoDate(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return year + "-" + month + "-" + day;
}

function recentDates(days) {
  const out = [];
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const date = new Date();
    date.setDate(date.getDate() - offset);
    out.push(localIsoDate(date));
  }
  return out;
}

function formatMinutes(value) {
  const minutes = Math.max(0, Math.round(Number(value) || 0));
  if (minutes < 60) return minutes + "m";
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return hours + "h" + (remainder ? " " + remainder + "m" : "");
}

function hourLabel(hour) {
  const date = new Date();
  date.setHours(hour, 0, 0, 0);
  return date.toLocaleTimeString([], { hour: "numeric" });
}

function findPeak(bucketDays, categoryTest) {
  const byHour = Array.from({ length: 24 }, () => ({ minutes: 0, dates: new Set() }));
  bucketDays.forEach(({ date, buckets }) => {
    (buckets || []).forEach((bucket) => {
      const hour = Math.floor((bucket.startMin || 0) / 60);
      const minutes = (bucket.apps || [])
        .filter((item) => categoryTest(item.category))
        .reduce((sum, item) => sum + (Number(item.minutes) || 0), 0);
      if (minutes > 0 && byHour[hour]) {
        byHour[hour].minutes += minutes;
        byHour[hour].dates.add(date);
      }
    });
  });

  let best = null;
  for (let hour = 0; hour < 23; hour += 1) {
    const dates = new Set([...byHour[hour].dates, ...byHour[hour + 1].dates]);
    const minutes = byHour[hour].minutes + byHour[hour + 1].minutes;
    if (!dates.size || !minutes) continue;
    const score = minutes / dates.size;
    if (!best || score > best.score) best = { hour, days: dates.size, score };
  }
  return best;
}

export default function Insights() {
  const [range, setRange] = useState("7");
  const [trend, setTrend] = useState([]);
  const [topApps, setTopApps] = useState([]);
  const [focusBlocks, setFocusBlocks] = useState([]);
  const [week, setWeek] = useState(null);
  const [bucketDays, setBucketDays] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const today = localIsoDate();
  const days = Number(range);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    const dates = recentDates(days);
    Promise.all([
      api.activity.trend(days),
      api.activity.topApps(today, 8),
      api.activity.focusBlocks(today, 12),
      api.activity.weekWork(),
      Promise.all(
        dates.map((date) =>
          api.activity.buckets(date)
            .then((buckets) => ({ date, buckets: buckets || [] }))
            .catch(() => ({ date, buckets: [] })),
        ),
      ),
    ])
      .then(([nextTrend, apps, blocks, weekSummary, buckets]) => {
        if (!alive) return;
        setTrend(nextTrend || []);
        setTopApps(apps || []);
        setFocusBlocks(blocks || []);
        setWeek(weekSummary || null);
        setBucketDays(buckets || []);
      })
      .catch((error) => {
        if (alive) setMessage(error?.message || "Insights could not be loaded.");
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [range, days, today]);

  const totals = useMemo(() => {
    const result = {
      productive: 0,
      distraction: 0,
      neutral: 0,
      rest: 0,
      leisure: 0,
      mobile: 0,
    };
    trend.forEach((day) => {
      Object.keys(result).forEach((key) => {
        result[key] += Number(day[key]) || 0;
      });
    });
    return result;
  }, [trend]);

  const focusMinutes = focusBlocks.reduce(
    (sum, block) => sum + (Number(block.minutes) || 0),
    0,
  );
  const peakFocus = useMemo(
    () => findPeak(bucketDays, (category) => category === "productive"),
    [bucketDays],
  );
  const peakLeisure = useMemo(
    () => findPeak(
      bucketDays,
      (category) => category === "leisure" || category === "distraction",
    ),
    [bucketDays],
  );
  const tracked = Object.values(totals).reduce((sum, value) => sum + value, 0);
  const maxDay = Math.max(
    1,
    ...trend.map((day) =>
      CATEGORIES.reduce((sum, item) => sum + (Number(day[item[0]]) || 0), 0),
    ),
  );
  const focusShare = tracked ? Math.round((totals.productive / tracked) * 100) : 0;

  async function startFocus() {
    await api.timer.start({
      kind: "task",
      title: "Focused work",
      planned_minutes: 25,
    });
    setMessage("A 25-minute focus session is running.");
  }

  return (
    <div className="product-page insights-page">
      <PageHeader
        eyebrow="Insights"
        title="Understand your rhythm, then protect it."
        description="A calm view of focused work, leisure, and the times of day that consistently help or derail you."
        actions={
          <button type="button" className="primary" onClick={startFocus}>
            Start focus
          </button>
        }
      >
        <SegmentedTabs
          items={RANGES}
          value={range}
          onChange={setRange}
          label="Insight time range"
        />
      </PageHeader>

      {message && <div className="product-notice" role="status">{message}</div>}

      <div className="product-metric-grid">
        <MetricCard
          label="Focused work"
          value={formatMinutes(totals.productive)}
          detail={focusShare ? focusShare + "% of tracked time" : "Build your baseline"}
          tone="focus"
        />
        <MetricCard
          label="Deliberate sessions today"
          value={formatMinutes(focusMinutes)}
          detail={focusBlocks.length + " timed block" + (focusBlocks.length === 1 ? "" : "s")}
        />
        <MetricCard
          label="Leisure"
          value={formatMinutes(totals.leisure)}
          detail="Intentional downtime"
          tone="leisure"
        />
        <MetricCard
          label="Weekly pace"
          value={week?.onPace ? "On pace" : formatMinutes(week?.behindMin) + " behind"}
          detail={week ? formatMinutes(week.minutes) + " of " + week.targetHours + "h" : "No target yet"}
          tone={week?.onPace ? "good" : "warning"}
        />
      </div>

      <div className="insights-grid">
        <section className="product-panel insights-timeline">
          <SectionHeading
            title="Where the time went"
            detail={loading ? "Reading your activity..." : formatMinutes(tracked) + " tracked"}
          />
          {!loading && tracked === 0 ? (
            <EmptyState
              title="No activity yet"
              detail="Keep Apex running or sync Android usage to begin building a useful pattern."
            />
          ) : (
            <div className="insight-days">
              {trend.map((day) => {
                const total = CATEGORIES.reduce(
                  (sum, item) => sum + (Number(day[item[0]]) || 0),
                  0,
                );
                return (
                  <div className="insight-day" key={day.date}>
                    <span>{days === 1 ? "Today" : new Date(day.date + "T12:00:00").toLocaleDateString([], { weekday: "short" })}</span>
                    <div className="insight-day-track" title={formatMinutes(total)}>
                      <div className="insight-day-stack" style={{ width: String((total / maxDay) * 100) + "%" }}>
                        {CATEGORIES.map(([key, label, color]) => {
                          const value = Number(day[key]) || 0;
                          if (!value || !total) return null;
                          return (
                            <i
                              key={key}
                              style={{ width: String((value / total) * 100) + "%", background: color }}
                              title={label + ": " + formatMinutes(value)}
                            />
                          );
                        })}
                      </div>
                    </div>
                    <small>{formatMinutes(total)}</small>
                  </div>
                );
              })}
            </div>
          )}
          <div className="insight-legend">
            {CATEGORIES.slice(0, 5).map(([key, label, color]) => (
              <span key={key}><i style={{ background: color }} />{label}</span>
            ))}
          </div>
        </section>

        <section className="product-panel insight-patterns">
          <SectionHeading
            title="Your strongest windows"
            detail="Based only on observed activity, never invented by AI."
          />
          <PatternCard
            label="Focus window"
            peak={peakFocus}
            empty="Use focused apps across a few days to reveal a pattern."
          />
          <PatternCard
            label="Leisure window"
            peak={peakLeisure}
            empty="Intentional leisure and distraction patterns will appear here."
          />
          <p className="insight-confidence">
            {Math.max(peakFocus?.days || 0, peakLeisure?.days || 0) >= 7
              ? "Established pattern · seven or more observed days"
              : "Early estimate · Apex will become more confident after seven observed days"}
          </p>
        </section>
      </div>

      <section className="product-panel">
        <SectionHeading
          title="Top activity today"
          detail="Correct categorization is more useful than a mysterious score."
        />
        {topApps.length ? (
          <div className="insight-app-list">
            {topApps.map((app) => (
              <div className="insight-app-row" key={(app.app || "unknown") + (app.category || "")}>
                <span className={"insight-category-dot cat-" + (app.category || "neutral")} />
                <div>
                  <strong>{app.app || "Unknown activity"}</strong>
                  <small>{app.category || "neutral"} · {app.sources || "desktop"}</small>
                </div>
                <b>{formatMinutes(app.minutes)}</b>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState title="Nothing tracked today" detail="This view updates as desktop and phone activity arrives." />
        )}
      </section>
    </div>
  );
}

function PatternCard({ label, peak, empty }) {
  return (
    <div className="insight-pattern-card">
      <span>{label}</span>
      {peak ? (
        <>
          <strong>{hourLabel(peak.hour)} – {hourLabel(peak.hour + 2)}</strong>
          <small>{peak.days} observed day{peak.days === 1 ? "" : "s"}</small>
        </>
      ) : (
        <p>{empty}</p>
      )}
    </div>
  );
}
