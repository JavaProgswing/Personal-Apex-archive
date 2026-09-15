import React, { useEffect, useMemo, useState } from "react";
import api from "../../lib/api.js";
import {
  PageHeader,
  SectionHeading,
} from "../ui/ProductUI.jsx";

const PROMPTS = [
  "What mattered today?",
  "What gave or drained energy?",
  "What should tomorrow know?",
];

function localIsoDate(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return year + "-" + month + "-" + day;
}

function dateLabel(value, full = false) {
  if (!value) return "";
  const date = new Date(value + "T12:00:00");
  return date.toLocaleDateString([], full
    ? { weekday: "long", month: "long", day: "numeric", year: "numeric" }
    : { month: "short", day: "numeric" });
}

export default function Journal({ go }) {
  const today = localIsoDate();
  const [selected, setSelected] = useState(today);
  const [dates, setDates] = useState([]);
  const [body, setBody] = useState("");
  const [summary, setSummary] = useState("");
  const [isPrivate, setIsPrivate] = useState(true);
  const [locked, setLocked] = useState(false);
  const [hasPasscode, setHasPasscode] = useState(false);
  const [passcode, setPasscode] = useState("");
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [index, passState] = await Promise.all([
          api.dayNotes.list(180),
          api.dayNotes.hasPasscode(),
        ]);
        if (!alive) return;
        setHasPasscode(Boolean(passState?.set));
        if (index?.locked) {
          setLocked(true);
          setDates([]);
          return;
        }
        setLocked(false);
        setDates(index?.dates || []);
        const note = await api.dayNotes.get(selected);
        if (!alive) return;
        if (note?.locked) {
          setLocked(true);
          return;
        }
        setBody(note?.body || "");
        setSummary(note?.summary || "");
        setIsPrivate(note?.private !== 0);
        setDirty(false);
      } catch (error) {
        if (alive) setMessage(error?.message || "Journal could not be loaded.");
      }
    })();
    return () => {
      alive = false;
    };
  }, [selected]);

  const writtenDates = useMemo(
    () => new Set(dates.map((entry) => entry.date)),
    [dates],
  );

  async function reloadIndex() {
    const index = await api.dayNotes.list(180);
    if (!index?.locked) setDates(index?.dates || []);
  }

  async function save() {
    if (locked) return;
    setBusy(true);
    setMessage("");
    try {
      const result = await api.dayNotes.upsert({
        date: selected,
        body,
        isPrivate,
      });
      if (result?.locked) {
        setLocked(true);
        return;
      }
      setDirty(false);
      setMessage("Saved locally.");
      await reloadIndex();
    } catch (error) {
      setMessage(error?.message || "Could not save this entry.");
    } finally {
      setBusy(false);
    }
  }

  async function unlock(event) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const result = await api.dayNotes.unlock(passcode);
      if (!result?.ok) {
        setMessage(result?.error || "That passcode did not match.");
        return;
      }
      setPasscode("");
      setLocked(false);
      const index = await api.dayNotes.list(180);
      setDates(index?.dates || []);
      const note = await api.dayNotes.get(selected);
      setBody(note?.body || "");
      setSummary(note?.summary || "");
      setIsPrivate(note?.private !== 0);
      setDirty(false);
    } finally {
      setBusy(false);
    }
  }

  async function lockJournal() {
    await api.dayNotes.lock();
    setBody("");
    setSummary("");
    setLocked(true);
  }

  async function summarize() {
    if (!body.trim()) return;
    if (dirty) await save();
    setBusy(true);
    setMessage("Writing a private one-line summary...");
    try {
      const model = await api.settings.get("ollama.model");
      const result = await api.dayNotes.summarize({ date: selected, model });
      if (result?.ok) {
        setSummary(result.summary || "");
        setMessage("Summary saved.");
      } else {
        setMessage(result?.error || "Summary is unavailable.");
      }
    } catch (error) {
      setMessage(error?.message || "Summary is unavailable.");
    } finally {
      setBusy(false);
    }
  }

  async function removeEntry() {
    if (!writtenDates.has(selected)) return;
    if (!confirm("Delete this journal entry? This cannot be undone.")) return;
    await api.dayNotes.delete(selected);
    setBody("");
    setSummary("");
    setDirty(false);
    setMessage("Entry deleted.");
    await reloadIndex();
  }

  function addPrompt(prompt) {
    const prefix = body.trim() ? "\n\n" : "";
    setBody(body + prefix + prompt + "\n");
    setDirty(true);
  }

  const currentMeta = dates.find((entry) => entry.date === selected);

  return (
    <div className="product-page journal-page">
      <PageHeader
        eyebrow="Journal"
        title="A private place to remember the day."
        description="Write first. Attach meaning later. Your entry stays local unless you deliberately ask Apex to summarize it."
        actions={
          <div className="row">
            <button type="button" className="ghost" onClick={() => setSelected(today)}>
              Today
            </button>
            {hasPasscode && !locked && (
              <button type="button" className="ghost" onClick={lockJournal}>
                Lock
              </button>
            )}
          </div>
        }
      />

      {locked ? (
        <div className="journal-lock-card">
          <div className="journal-lock-mark" aria-hidden>◇</div>
          <h2>Your journal is locked</h2>
          <p>Enter the journal passcode. It stays unlocked for fifteen minutes.</p>
          <form onSubmit={unlock}>
            <input
              type="password"
              value={passcode}
              onChange={(event) => setPasscode(event.target.value)}
              placeholder="Journal passcode"
              aria-label="Journal passcode"
              autoFocus
            />
            <button className="primary" type="submit" disabled={busy || !passcode}>
              {busy ? "Unlocking..." : "Unlock journal"}
            </button>
          </form>
          {message && <div className="journal-status" role="status">{message}</div>}
          <button type="button" className="link-button" onClick={() => go("settings")}>
            Privacy and recovery settings
          </button>
        </div>
      ) : (
        <div className="journal-workspace">
          <aside className="journal-index">
            <SectionHeading
              title="Entries"
              detail={dates.length ? String(dates.length) + " days written" : "Start with today"}
            />
            <button
              type="button"
              className={"journal-date-row " + (selected === today ? "active" : "")}
              onClick={() => setSelected(today)}
            >
              <span>Today</span>
              <small>{writtenDates.has(today) ? "Written" : "New entry"}</small>
            </button>
            {dates.filter((entry) => entry.date !== today).map((entry) => (
              <button
                type="button"
                key={entry.date}
                className={"journal-date-row " + (selected === entry.date ? "active" : "")}
                onClick={() => setSelected(entry.date)}
              >
                <span>{dateLabel(entry.date)}</span>
                <small>{entry.chars || 0} characters</small>
              </button>
            ))}
          </aside>

          <article className="journal-editor">
            <div className="journal-editor-head">
              <div>
                <div className="product-eyebrow">
                  {selected === today ? "Today" : "Past entry"}
                </div>
                <h2>{dateLabel(selected, true)}</h2>
                <small>
                  {currentMeta?.updated_at
                    ? "Last saved " + new Date(currentMeta.updated_at).toLocaleString()
                    : "Not saved yet"}
                </small>
              </div>
              <label className="journal-private-toggle">
                <input
                  type="checkbox"
                  checked={isPrivate}
                  onChange={(event) => {
                    setIsPrivate(event.target.checked);
                    setDirty(true);
                  }}
                />
                Private
              </label>
            </div>

            <div className="journal-prompts" aria-label="Reflection prompts">
              {PROMPTS.map((prompt) => (
                <button type="button" key={prompt} onClick={() => addPrompt(prompt)}>
                  {prompt}
                </button>
              ))}
            </div>

            <textarea
              className="journal-textarea"
              value={body}
              onChange={(event) => {
                setBody(event.target.value);
                setDirty(true);
              }}
              placeholder="What is worth remembering about today?"
              aria-label={"Journal entry for " + dateLabel(selected, true)}
            />

            {summary && (
              <div className="journal-summary">
                <span>Apex summary</span>
                <p>{summary}</p>
              </div>
            )}

            <div className="journal-editor-footer">
              <div className="journal-status" role="status" aria-live="polite">
                {dirty ? "Unsaved changes" : message || "Saved locally"}
              </div>
              <div className="row">
                {writtenDates.has(selected) && (
                  <button type="button" className="ghost" onClick={removeEntry}>
                    Delete
                  </button>
                )}
                <button
                  type="button"
                  className="ghost"
                  onClick={summarize}
                  disabled={busy || !body.trim()}
                >
                  Summarize
                </button>
                <button
                  type="button"
                  className="primary"
                  onClick={save}
                  disabled={busy || !dirty}
                >
                  {busy ? "Saving..." : "Save entry"}
                </button>
              </div>
            </div>
          </article>
        </div>
      )}
    </div>
  );
}
