import React, { useEffect, useMemo, useState } from "react";
import api from "../../lib/api.js";
import {
  EmptyState,
  MetricCard,
  PageHeader,
  SectionHeading,
} from "../ui/ProductUI.jsx";

const PLATFORM_LABELS = {
  leetcode: "LeetCode",
  codeforces: "Codeforces",
  codechef: "CodeChef",
};

const TRACKS = [
  "Arrays & hashing",
  "Two pointers",
  "Sliding window",
  "Binary search",
  "Linked lists",
  "Trees",
  "Graphs",
  "Dynamic programming",
  "Greedy",
  "Strings",
  "Bit manipulation",
  "Number theory",
];

const QUESTION_BANK = [
  ["Two Sum", "two-sum", "Arrays & hashing", "easy"],
  ["Group Anagrams", "group-anagrams", "Arrays & hashing", "medium"],
  ["Product of Array Except Self", "product-of-array-except-self", "Arrays & hashing", "medium"],
  ["Valid Palindrome", "valid-palindrome", "Two pointers", "easy"],
  ["3Sum", "3sum", "Two pointers", "medium"],
  ["Container With Most Water", "container-with-most-water", "Two pointers", "medium"],
  ["Best Time to Buy and Sell Stock", "best-time-to-buy-and-sell-stock", "Sliding window", "easy"],
  ["Longest Substring Without Repeating Characters", "longest-substring-without-repeating-characters", "Sliding window", "medium"],
  ["Minimum Window Substring", "minimum-window-substring", "Sliding window", "hard"],
  ["Binary Search", "binary-search", "Binary search", "easy"],
  ["Search in Rotated Sorted Array", "search-in-rotated-sorted-array", "Binary search", "medium"],
  ["Median of Two Sorted Arrays", "median-of-two-sorted-arrays", "Binary search", "hard"],
  ["Reverse Linked List", "reverse-linked-list", "Linked lists", "easy"],
  ["Merge Two Sorted Lists", "merge-two-sorted-lists", "Linked lists", "easy"],
  ["LRU Cache", "lru-cache", "Linked lists", "medium"],
  ["Maximum Depth of Binary Tree", "maximum-depth-of-binary-tree", "Trees", "easy"],
  ["Validate Binary Search Tree", "validate-binary-search-tree", "Trees", "medium"],
  ["Binary Tree Maximum Path Sum", "binary-tree-maximum-path-sum", "Trees", "hard"],
  ["Number of Islands", "number-of-islands", "Graphs", "medium"],
  ["Course Schedule", "course-schedule", "Graphs", "medium"],
  ["Word Ladder", "word-ladder", "Graphs", "hard"],
  ["Climbing Stairs", "climbing-stairs", "Dynamic programming", "easy"],
  ["House Robber", "house-robber", "Dynamic programming", "medium"],
  ["Edit Distance", "edit-distance", "Dynamic programming", "hard"],
  ["Maximum Subarray", "maximum-subarray", "Greedy", "medium"],
  ["Jump Game", "jump-game", "Greedy", "medium"],
  ["Candy", "candy", "Greedy", "hard"],
  ["Valid Anagram", "valid-anagram", "Strings", "easy"],
  ["Longest Common Prefix", "longest-common-prefix", "Strings", "easy"],
  ["Longest Valid Parentheses", "longest-valid-parentheses", "Strings", "hard"],
  ["Single Number", "single-number", "Bit manipulation", "easy"],
  ["Counting Bits", "counting-bits", "Bit manipulation", "easy"],
  ["Maximum XOR of Two Numbers in an Array", "maximum-xor-of-two-numbers-in-an-array", "Bit manipulation", "medium"],
  ["Happy Number", "happy-number", "Number theory", "easy"],
  ["Pow(x, n)", "powx-n", "Number theory", "medium"],
  ["Count Primes", "count-primes", "Number theory", "medium"],
].map(([title, slug, topic, difficulty]) => ({
  title,
  slug,
  topic,
  difficulty,
  platform: "leetcode",
  url: `https://leetcode.com/problems/${slug}/`,
}));

const PROFILE_URLS = {
  leetcode: (handle) => `https://leetcode.com/u/${encodeURIComponent(handle)}/`,
  codeforces: (handle) => `https://codeforces.com/profile/${encodeURIComponent(handle)}`,
  codechef: (handle) => `https://www.codechef.com/users/${encodeURIComponent(handle)}`,
};

function localIsoDate(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return year + "-" + month + "-" + day;
}

function normalizeCache(value) {
  if (!value) return null;
  return value.results ? { ...value.results, cached_at: value.cached_at } : value;
}

function recommendedDifficulty(choice, rating) {
  if (choice !== "smart") return choice;
  if ((Number(rating) || 0) >= 1750) return "hard";
  if ((Number(rating) || 0) >= 1250) return "medium";
  return "easy";
}

export default function Practice() {
  const [data, setData] = useState(null);
  const [roadmap, setRoadmap] = useState(null);
  const [tracks, setTracks] = useState([]);
  const [handles, setHandles] = useState({});
  const [draftHandles, setDraftHandles] = useState({ leetcode: "", codeforces: "", codechef: "" });
  const [showProfiles, setShowProfiles] = useState(false);
  const [loading, setLoading] = useState(true);
  const [savingProfiles, setSavingProfiles] = useState(false);
  const [message, setMessage] = useState("");
  const [recentPlatform, setRecentPlatform] = useState("all");
  const [difficulty, setDifficulty] = useState("smart");
  const [recommendationIndex, setRecommendationIndex] = useState(0);

  useEffect(() => {
    let alive = true;
    Promise.all([
      api.cp.selfCached(),
      api.roadmap.stats(),
      api.settings.get("practice.preferredTracks"),
      api.settings.all(),
    ])
      .then(([cached, nextRoadmap, savedTracks, settings]) => {
        if (!alive) return;
        const normalized = normalizeCache(cached);
        const configured = {
          leetcode: settings?.["cp.leetcode"] || "",
          codeforces: settings?.["cp.codeforces"] || "",
          codechef: settings?.["cp.codechef"] || "",
        };
        setHandles(configured);
        setDraftHandles(configured);
        setShowProfiles(!Object.values(configured).some(Boolean));
        setData(normalized);
        setRoadmap(nextRoadmap || null);
        try {
          setTracks(JSON.parse(savedTracks || "[]"));
        } catch {
          setTracks([]);
        }
        const missingConfigured = Object.keys(configured).some(
          (key) => configured[key] && !normalized?.[key],
        );
        if (missingConfigured) {
          setMessage("Loading missing coding profiles...");
          api.cp.self().then((fresh) => {
            if (!alive) return;
            if (fresh?.results) {
              setData({ ...fresh.results, cached_at: new Date().toISOString() });
              setMessage("");
            }
          }).catch(() => {});
        }
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  const submissions = useMemo(() => {
    if (!data) return [];
    const rows = [];
    Object.keys(PLATFORM_LABELS).forEach((platform) => {
      (data[platform]?.submissions || []).forEach((submission) => {
        rows.push({ ...submission, platform });
      });
    });
    return rows.sort(
      (a, b) => new Date(b.submitted_at || 0) - new Date(a.submitted_at || 0),
    );
  }, [data]);

  const recentCounts = useMemo(() => Object.keys(PLATFORM_LABELS).reduce((out, key) => {
    out[key] = submissions.filter((row) => row.platform === key).length;
    return out;
  }, {}), [submissions]);

  const visibleSubmissions = useMemo(() => {
    if (recentPlatform !== "all") {
      return submissions.filter((row) => row.platform === recentPlatform).slice(0, 8);
    }
    // Keep a busy source from pushing the other connected profile completely
    // out of view while still sorting the selected rows by recency.
    const balanced = Object.keys(PLATFORM_LABELS).flatMap((platform) =>
      submissions.filter((row) => row.platform === platform).slice(0, 4),
    );
    return balanced
      .sort((a, b) => new Date(b.submitted_at || 0) - new Date(a.submitted_at || 0))
      .slice(0, 8);
  }, [recentPlatform, submissions]);

  const desiredDifficulty = recommendedDifficulty(difficulty, data?.leetcode?.rating);
  const questionPool = useMemo(() => {
    const inTopics = tracks.length
      ? QUESTION_BANK.filter((question) => tracks.includes(question.topic))
      : QUESTION_BANK;
    const exact = inTopics.filter((question) => question.difficulty === desiredDifficulty);
    return exact.length ? exact : inTopics.length ? inTopics : QUESTION_BANK;
  }, [desiredDifficulty, tracks]);
  const recommendation = questionPool[recommendationIndex % questionPool.length];
  const focusMinutes = recommendation?.difficulty === "hard" ? 50 : recommendation?.difficulty === "medium" ? 35 : 25;

  const today = localIsoDate();
  const solvedToday = submissions.filter(
    (submission) =>
      submission.submitted_at && localIsoDate(new Date(submission.submitted_at)) === today &&
      (!submission.verdict || /accepted|ok|ac/i.test(submission.verdict)),
  );
  const activePlatforms = Object.keys(PLATFORM_LABELS).filter(
    (key) => data?.[key] || handles[key],
  );
  const roadmapPct = roadmap?.roadmapTotal
    ? Math.round((roadmap.roadmapDone / roadmap.roadmapTotal) * 100)
    : 0;
  const totalSolved = activePlatforms.reduce(
    (sum, key) => sum + (Number(data?.[key]?.totalSolved) || 0),
    0,
  );

  async function refresh() {
    setLoading(true);
    setMessage("Refreshing coding profiles...");
    try {
      const result = await api.cp.self();
      if (result?.results) {
        setData({ ...result.results, cached_at: new Date().toISOString() });
        setMessage("Practice stats are up to date.");
      } else {
        setMessage(result?.error || "Add at least one coding handle first.");
      }
    } catch (error) {
      setMessage(error?.message || "Could not refresh coding profiles.");
    } finally {
      setLoading(false);
    }
  }

  async function saveProfiles(event) {
    event.preventDefault();
    const next = Object.fromEntries(
      Object.entries(draftHandles).map(([key, value]) => [key, String(value || "").trim()]),
    );
    setSavingProfiles(true);
    try {
      await Promise.all(Object.keys(PLATFORM_LABELS).map((key) =>
        api.settings.set(`cp.${key}`, next[key] || ""),
      ));
      setHandles(next);
      setShowProfiles(false);
      setMessage("Profiles saved. Fetching your latest stats...");
      await refresh();
    } finally {
      setSavingProfiles(false);
    }
  }

  async function importRoadmap() {
    const filePath = await api.settings.pickFile([
      { name: "Roadmap", extensions: ["html", "htm"] },
    ]);
    if (!filePath) return;
    const result = await api.roadmap.import(filePath);
    if (result?.ok) {
      setRoadmap(result);
      setMessage("Imported " + result.added + " milestone" + (result.added === 1 ? "" : "s") + ".");
    } else {
      setMessage(result?.error || "Roadmap import failed.");
    }
  }

  async function toggleTrack(track) {
    const next = tracks.includes(track)
      ? tracks.filter((item) => item !== track)
      : [...tracks, track];
    setTracks(next);
    setRecommendationIndex(0);
    await api.settings.set("practice.preferredTracks", JSON.stringify(next));
  }

  async function startSolve() {
    if (!recommendation) return;
    await api.timer.start({
      kind: "study",
      category: "productive",
      title: `Solve: ${recommendation.title}`,
      description: `${recommendation.topic} · ${recommendation.difficulty} · ${recommendation.url}`,
      planned_minutes: focusMinutes,
    });
    await api.ext.open(recommendation.url);
    setMessage(`${focusMinutes}-minute solve timer started. The problem is open in your browser.`);
  }

  async function saveProblem() {
    if (!recommendation) return;
    await api.tasks.create({
      title: `Solve ${recommendation.title}`,
      description: `${recommendation.topic} · ${recommendation.difficulty} LeetCode problem`,
      category: "DSA",
      priority: recommendation.difficulty === "hard" ? 2 : 3,
      estimated_minutes: focusMinutes,
      tags: ["practice", "leetcode", recommendation.topic.toLowerCase()],
      links: [recommendation.url],
    });
    setMessage(`Added “${recommendation.title}” to Tasks.`);
  }

  function openProfile(platform) {
    const handle = handles[platform] || data?.[platform]?.handle;
    if (handle && PROFILE_URLS[platform]) api.ext.open(PROFILE_URLS[platform](handle));
  }

  return (
    <div className="product-page practice-page">
      <PageHeader
        eyebrow="Practice"
        title="Know what to solve next."
        description="Pick a topic, start one focused problem, and keep LeetCode and Codeforces progress visible without spreadsheet work."
        actions={
          <div className="row practice-header-actions">
            <button type="button" className="ghost" onClick={() => setShowProfiles((value) => !value)}>
              Profiles
            </button>
            <button type="button" className="ghost" onClick={importRoadmap} title="Import an HTML roadmap">
              Import roadmap
            </button>
            <button type="button" className="primary" onClick={refresh} disabled={loading}>
              {loading ? "Refreshing..." : "Refresh stats"}
            </button>
          </div>
        }
      />

      {message && <div className="product-notice" role="status">{message}</div>}

      {showProfiles && (
        <form className="product-panel practice-profile-setup" onSubmit={saveProfiles}>
          <SectionHeading
            title="Your coding profiles"
            detail="Enter only the username — Apex handles the rest. Leave a service blank if you do not use it."
          />
          <div className="practice-profile-fields">
            {Object.keys(PLATFORM_LABELS).map((key) => (
              <label key={key}>
                <span>{PLATFORM_LABELS[key]} username</span>
                <input
                  value={draftHandles[key] || ""}
                  onChange={(event) => setDraftHandles((current) => ({ ...current, [key]: event.target.value }))}
                  placeholder={key === "leetcode" ? "e.g. rn9wWX2KZ1" : "username"}
                  autoCapitalize="none"
                  spellCheck="false"
                />
              </label>
            ))}
          </div>
          <div className="row practice-profile-actions">
            <button type="submit" className="primary" disabled={savingProfiles}>
              {savingProfiles ? "Saving..." : "Save and refresh"}
            </button>
            {activePlatforms.length > 0 && (
              <button type="button" className="ghost" onClick={() => setShowProfiles(false)}>Cancel</button>
            )}
          </div>
        </form>
      )}

      <div className="product-metric-grid">
        <MetricCard label="Solved today" value={String(solvedToday.length)} detail="Accepted across connected profiles" tone={solvedToday.length ? "good" : "neutral"} />
        <MetricCard
          label="LeetCode"
          value={data?.leetcode?.totalSolved != null ? String(data.leetcode.totalSolved) : "—"}
          detail={data?.leetcode?.rating ? `${data.leetcode.rating} contest rating` : handles.leetcode ? "Profile connected" : "Add your username"}
          tone="focus"
        />
        <MetricCard
          label="Codeforces"
          value={data?.codeforces?.rating != null ? String(data.codeforces.rating) : "—"}
          detail={data?.codeforces?.maxRating ? "Personal best " + data.codeforces.maxRating : handles.codeforces ? "Profile connected" : "Add your username"}
        />
        <MetricCard
          label="Roadmap"
          value={roadmap?.roadmapTotal ? roadmapPct + "%" : totalSolved ? `${totalSolved} total` : "Not started"}
          detail={roadmap?.roadmapTotal ? `${roadmap.roadmapDone} of ${roadmap.roadmapTotal} milestones` : "Optional — recommendations work without one"}
          tone={roadmapPct === 100 ? "good" : "neutral"}
        />
      </div>

      <div className="practice-workbench">
        <section className="product-panel practice-tracks">
          <SectionHeading
            title="1. Choose what to practise"
            detail={tracks.length ? `${tracks.length} topic${tracks.length === 1 ? "" : "s"} shaping your next problem` : "No filter — Apex will rotate through every core DSA topic"}
          />
          <div className="track-picker">
            {TRACKS.map((track) => (
              <button
                type="button"
                key={track}
                aria-pressed={tracks.includes(track)}
                className={tracks.includes(track) ? "active" : ""}
                onClick={() => toggleTrack(track)}
              >
                {track}
              </button>
            ))}
          </div>
          <div className="practice-difficulty" role="group" aria-label="Problem difficulty">
            <span>Difficulty</span>
            {["smart", "easy", "medium", "hard"].map((level) => (
              <button
                type="button"
                key={level}
                className={difficulty === level ? "active" : ""}
                onClick={() => { setDifficulty(level); setRecommendationIndex(0); }}
              >
                {level === "smart" ? "Smart" : level}
              </button>
            ))}
          </div>
        </section>

        <section className="product-panel practice-recommendation">
          <SectionHeading title="2. Your next problem" detail="One clear next action — no endless problem browsing" />
          <div className="practice-rec-meta">
            <span className={`practice-difficulty-badge ${recommendation?.difficulty}`}>{recommendation?.difficulty}</span>
            <span>{recommendation?.topic}</span>
            <span>{focusMinutes} min target</span>
          </div>
          <h2>{recommendation?.title}</h2>
          <p>Try a clean solution first. If you are stuck after half the timer, write down the missing idea before reading a hint.</p>
          <div className="practice-rec-actions">
            <button type="button" className="primary" onClick={startSolve}>Focus &amp; open</button>
            <button type="button" className="ghost" onClick={saveProblem}>Add to Tasks</button>
            <button type="button" className="ghost" onClick={() => setRecommendationIndex((value) => value + 1)}>Another</button>
          </div>
        </section>
      </div>

      {!activePlatforms.length && !loading ? (
        <EmptyState
          title="Recommendations are ready — connect profiles for progress"
          detail="You can solve the suggested problem now. Add LeetCode or Codeforces above when you want stats and recent activity."
          action={<button type="button" className="primary" onClick={() => setShowProfiles(true)}>Add profiles</button>}
        />
      ) : (
        <div className="practice-grid">
          <section className="product-panel">
            <SectionHeading title="Platform snapshot" detail={data?.cached_at ? "Updated " + new Date(data.cached_at).toLocaleString() : "Cached locally"} />
            <div className="practice-platform-grid">
              {activePlatforms.map((key) => (
                <PlatformCard
                  key={key}
                  name={PLATFORM_LABELS[key]}
                  data={data?.[key] || { ok: false, error: "Waiting for first refresh", handle: handles[key] }}
                  onOpen={() => openProfile(key)}
                />
              ))}
            </div>
          </section>

          <section className="product-panel">
            <SectionHeading title="Recent practice" detail="Switch platforms when one service has no public history" />
            <div className="practice-recent-tabs" role="tablist" aria-label="Recent practice platform">
              <button type="button" className={recentPlatform === "all" ? "active" : ""} onClick={() => setRecentPlatform("all")}>All · {submissions.length}</button>
              {activePlatforms.filter((key) => key !== "codechef").map((key) => (
                <button type="button" key={key} className={recentPlatform === key ? "active" : ""} onClick={() => setRecentPlatform(key)}>
                  {PLATFORM_LABELS[key]} · {recentCounts[key] || 0}
                </button>
              ))}
            </div>
            {visibleSubmissions.length ? (
              <div className="practice-submissions">
                {visibleSubmissions.map((submission, index) => (
                  <button
                    type="button"
                    key={(submission.problem_id || submission.title || "problem") + index}
                    className="practice-submission"
                    onClick={() => submission.url && api.ext.open(submission.url)}
                    disabled={!submission.url}
                  >
                    <span className={"platform-mark platform-" + submission.platform}>{PLATFORM_LABELS[submission.platform]?.slice(0, 2)}</span>
                    <span>
                      <strong>{submission.title || submission.problem_id || "Problem"}</strong>
                      <small>{submission.verdict || "Submitted"}{submission.rating ? " · " + submission.rating : ""}</small>
                    </span>
                    <time>{submission.submitted_at ? new Date(submission.submitted_at).toLocaleDateString([], { month: "short", day: "numeric" }) : ""}</time>
                  </button>
                ))}
              </div>
            ) : (
              <EmptyState
                title={recentPlatform === "leetcode" ? "No public LeetCode activity returned" : "No recent submissions here"}
                detail={recentPlatform === "leetcode" ? "Your solved totals are still connected. LeetCode sometimes keeps recent submissions private; open your profile to check privacy settings." : "Refresh after solving, or switch to another platform."}
                action={recentPlatform !== "all" && handles[recentPlatform] ? <button type="button" className="ghost" onClick={() => openProfile(recentPlatform)}>Open {PLATFORM_LABELS[recentPlatform]}</button> : null}
              />
            )}
          </section>
        </div>
      )}
    </div>
  );
}

function PlatformCard({ name, data, onOpen }) {
  if (!data?.ok) {
    return (
      <article className="practice-platform-card error-state">
        <span>{name}</span>
        <strong>Needs attention</strong>
        <small>{data?.error || "No data returned"}</small>
      </article>
    );
  }
  return (
    <article className="practice-platform-card">
      <div>
        <span>{name}</span>
        <small>@{data.handle}</small>
      </div>
      <strong>{data.rating != null ? data.rating + " rating" : data.totalSolved != null ? data.totalSolved + " solved" : data.stars != null ? data.stars + "★" : "Connected"}</strong>
      {data.easy != null && <small>{data.easy} easy · {data.medium} medium · {data.hard} hard</small>}
      {data.maxRating != null && <small>Best rating {data.maxRating}</small>}
      <button type="button" className="ghost xsmall practice-profile-open" onClick={onOpen}>Open profile</button>
    </article>
  );
}
