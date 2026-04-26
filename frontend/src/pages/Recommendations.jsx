import { useMemo, useState } from "react";
import { useLogs } from "../hooks/useLogs";
import { buildCarbonTwin, generateRecommendations, CATEGORY_COLORS } from "../utils/emissionEngine";

const PRIORITY_ORDER = { high: 0, medium: 1, low: 2 };
const PRIORITY_COLORS = { high: "var(--red)", medium: "var(--amber)", low: "var(--green-vivid)" };

export default function Recommendations({ user }) {
  const { logs } = useLogs(user.id);
  const twin = useMemo(() => buildCarbonTwin(logs), [logs]);
  const allRecs = useMemo(() => generateRecommendations(twin, logs), [twin, logs]);

  const [filter, setFilter] = useState("all");
  const [dismissed, setDismissed] = useState(new Set());
  const [done, setDone] = useState(new Set());

  const filtered = allRecs
    .filter((r) => !dismissed.has(r.title))
    .filter((r) => filter === "all" || r.priority === filter || r.category === filter)
    .sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]);

  const totalSaving = allRecs
    .filter((r) => done.has(r.title))
    .reduce((s, r) => s + (r.saving_pct || 0), 0);

  const categories = [...new Set(allRecs.map((r) => r.category))];

  return (
    <div>
      <div className="page-header">
        <div className="flex items-center justify-between">
          <div>
            <div className="page-title">Action Plan</div>
            <div className="page-subtitle">PERSONALIZED RECOMMENDATIONS · HYBRID RULE + ML ENGINE</div>
          </div>
          {done.size > 0 && (
            <div style={{ textAlign: "right" }}>
              <div style={{ fontSize: 11, color: "var(--text-muted)", fontFamily: "var(--font-mono)" }}>EST. IMPACT</div>
              <div style={{ fontSize: 24, fontWeight: 800, color: "var(--green-vivid)" }}>~{Math.min(totalSaving, 100)}%</div>
              <div style={{ fontSize: 11, color: "var(--text-muted)" }}>if all marked done</div>
            </div>
          )}
        </div>
      </div>

      {/* Summary */}
      <div className="stat-grid mb-24">
        <div className="stat-card">
          <div className="stat-label">Recommendations</div>
          <div className="stat-value">{allRecs.length}</div>
          <div className="stat-delta">{allRecs.filter((r) => r.priority === "high").length} high priority</div>
        </div>
        <div className="stat-card red">
          <div className="stat-label">High Priority</div>
          <div className="stat-value" style={{ color: "var(--red)" }}>{allRecs.filter((r) => r.priority === "high").length}</div>
        </div>
        <div className="stat-card amber">
          <div className="stat-label">Medium Priority</div>
          <div className="stat-value" style={{ color: "var(--amber)" }}>{allRecs.filter((r) => r.priority === "medium").length}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Completed</div>
          <div className="stat-value" style={{ color: "var(--green-vivid)" }}>{done.size}</div>
        </div>
      </div>

      {/* Filter bar */}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 24 }}>
        {["all", "high", "medium", "low", ...categories].map((f) => (
          <button
            key={f}
            className={`btn btn-sm ${filter === f ? "btn-primary" : "btn-ghost"}`}
            onClick={() => setFilter(f)}
          >
            {f}
          </button>
        ))}
      </div>

      {/* Recs list */}
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {filtered.length === 0 && (
          <div style={{ textAlign: "center", padding: "40px 0", color: "var(--text-muted)", fontSize: 13 }}>
            No recommendations found for this filter.
          </div>
        )}
        {filtered.map((rec) => (
          <div
            key={rec.title}
            className="rec-card"
            style={{
              opacity: done.has(rec.title) ? 0.6 : 1,
              borderColor: done.has(rec.title) ? "var(--green-mid)" : undefined,
            }}
          >
            <div className="rec-icon">{rec.icon}</div>
            <div className="rec-body">
              <div className="flex items-center gap-8 mb-8">
                <div className="rec-title" style={{ textDecoration: done.has(rec.title) ? "line-through" : "none" }}>
                  {rec.title}
                </div>
                <span style={{
                  fontSize: 10, padding: "2px 7px", borderRadius: 3,
                  background: PRIORITY_COLORS[rec.priority] + "22",
                  color: PRIORITY_COLORS[rec.priority],
                  fontFamily: "var(--font-mono)", fontWeight: 700, flexShrink: 0,
                }}>
                  {rec.priority}
                </span>
                <span className="tag" style={{ flexShrink: 0 }}>{rec.category}</span>
              </div>
              <div className="rec-desc">{rec.desc}</div>
              <div className="rec-impact">⬇ {rec.impact}</div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6, flexShrink: 0 }}>
              <button
                className={`btn btn-sm ${done.has(rec.title) ? "btn-primary" : "btn-ghost"}`}
                onClick={() => setDone((prev) => {
                  const n = new Set(prev);
                  if (n.has(rec.title)) n.delete(rec.title);
                  else n.add(rec.title);
                  return n;
                })}
              >
                {done.has(rec.title) ? "✓ Done" : "Mark Done"}
              </button>
              <button
                className="btn btn-ghost btn-sm"
                style={{ fontSize: 10 }}
                onClick={() => setDismissed((prev) => new Set([...prev, rec.title]))}
              >
                Dismiss
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Category impact breakdown */}
      <div className="card mt-24">
        <div className="card-title">Potential Savings by Category</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 16 }}>
          {categories.map((cat) => {
            const catRecs = allRecs.filter((r) => r.category === cat);
            const maxSaving = catRecs.reduce((s, r) => s + (r.saving_pct || 0), 0);
            return (
              <div key={cat} style={{ padding: "14px", background: "var(--bg-elevated)", borderRadius: 6, border: `1px solid ${CATEGORY_COLORS[cat]}33` }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: CATEGORY_COLORS[cat], marginBottom: 8 }}>
                  {cat}
                </div>
                <div style={{ fontSize: 11, color: "var(--text-muted)", marginBottom: 6 }}>{catRecs.length} recommendations</div>
                <div style={{ fontSize: 20, fontWeight: 800, color: "var(--text-primary)" }}>
                  up to {maxSaving}%
                </div>
                <div style={{ fontSize: 11, color: "var(--text-muted)" }}>reduction potential</div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
