import { useMemo } from "react";
import { useLogs } from "../hooks/useLogs";
import { buildCarbonTwin, groupByDate, CATEGORY_COLORS, CATEGORY_ICONS, predictFuture } from "../utils/emissionEngine";

function BarChart({ dailyValues, predictions }) {
  const all = [...dailyValues.slice(-14), ...predictions];
  const max = Math.max(...all.map((d) => d.value), 1);

  return (
    <div style={{ overflowX: "auto" }}>
      <div style={{ display: "flex", gap: 4, alignItems: "flex-end", height: 180, minWidth: 400 }}>
        {dailyValues.slice(-14).map((d, i) => (
          <div key={i} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 4, height: "100%" }}>
            <div style={{ flex: 1, display: "flex", alignItems: "flex-end", width: "100%" }}>
              <div
                title={`${d.date}: ${d.value.toFixed(2)} kg CO₂e`}
                style={{
                  width: "100%",
                  height: `${Math.max(4, (d.value / max) * 100)}%`,
                  background: "var(--green-mid)",
                  borderRadius: "2px 2px 0 0",
                  cursor: "pointer",
                  transition: "all 0.3s ease",
                }}
                onMouseEnter={(e) => { e.target.style.background = "var(--green-vivid)"; }}
                onMouseLeave={(e) => { e.target.style.background = "var(--green-mid)"; }}
              />
            </div>
            {i % 3 === 0 && <div style={{ fontSize: 9, color: "var(--text-muted)", fontFamily: "var(--font-mono)", whiteSpace: "nowrap" }}>{d.date?.slice(5)}</div>}
          </div>
        ))}
        {predictions.map((d, i) => (
          <div key={`p${i}`} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 4, height: "100%" }}>
            <div style={{ flex: 1, display: "flex", alignItems: "flex-end", width: "100%" }}>
              <div
                title={`Predicted: ${d.value.toFixed(2)} kg CO₂e`}
                style={{
                  width: "100%",
                  height: `${Math.max(4, (d.value / max) * 100)}%`,
                  background: "rgba(45,255,110,0.25)",
                  borderRadius: "2px 2px 0 0",
                  border: "1px dashed var(--green-mid)",
                  borderBottom: "none",
                }}
              />
            </div>
            <div style={{ fontSize: 9, color: "var(--text-muted)", fontFamily: "var(--font-mono)" }}>P{i + 1}</div>
          </div>
        ))}
      </div>
      <div style={{ borderTop: "1px dashed var(--border-mid)", marginTop: 4, paddingTop: 8, display: "flex", gap: 16, justifyContent: "flex-end" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, color: "var(--text-muted)" }}>
          <div style={{ width: 10, height: 10, background: "var(--green-mid)", borderRadius: 2 }} /> Actual
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, color: "var(--text-muted)" }}>
          <div style={{ width: 10, height: 10, background: "rgba(45,255,110,0.25)", border: "1px dashed var(--green-mid)", borderRadius: 2 }} /> Predicted
        </div>
      </div>
    </div>
  );
}

function PieChart({ byCategory }) {
  const total = Object.values(byCategory).reduce((a, b) => a + b, 0);
  if (total === 0) return <div style={{ color: "var(--text-muted)", fontSize: 13 }}>No data yet</div>;

  const entries = Object.entries(byCategory).sort(([, a], [, b]) => b - a);
  let cumulative = 0;

  const size = 130;
  const cx = size / 2, cy = size / 2, r = 48, innerR = 28;

  const slices = entries.map(([cat, val]) => {
    const pct = val / total;
    const startAngle = cumulative * 2 * Math.PI - Math.PI / 2;
    const endAngle = (cumulative + pct) * 2 * Math.PI - Math.PI / 2;
    cumulative += pct;

    const x1 = cx + r * Math.cos(startAngle);
    const y1 = cy + r * Math.sin(startAngle);
    const x2 = cx + r * Math.cos(endAngle);
    const y2 = cy + r * Math.sin(endAngle);
    const ix1 = cx + innerR * Math.cos(startAngle);
    const iy1 = cy + innerR * Math.sin(startAngle);
    const ix2 = cx + innerR * Math.cos(endAngle);
    const iy2 = cy + innerR * Math.sin(endAngle);
    const large = pct > 0.5 ? 1 : 0;

    return {
      cat, val, pct,
      d: `M ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2} L ${ix2} ${iy2} A ${innerR} ${innerR} 0 ${large} 0 ${ix1} ${iy1} Z`,
    };
  });

  return (
    <div className="pie-wrap">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ flexShrink: 0 }}>
        {slices.map((s) => (
          <path key={s.cat} d={s.d} fill={CATEGORY_COLORS[s.cat] || "#888"} opacity={0.85}>
            <title>{s.cat}: {s.val.toFixed(2)} kg CO₂e ({(s.pct * 100).toFixed(1)}%)</title>
          </path>
        ))}
        <circle cx={cx} cy={cy} r={innerR - 2} fill="var(--bg-card)" />
        <text x={cx} y={cy - 4} textAnchor="middle" fontSize="10" fill="var(--text-muted)" fontFamily="var(--font-mono)">Total</text>
        <text x={cx} y={cy + 10} textAnchor="middle" fontSize="11" fill="var(--text-primary)" fontFamily="var(--font-mono)" fontWeight="700">{total.toFixed(0)}</text>
        <text x={cx} y={cy + 22} textAnchor="middle" fontSize="7" fill="var(--text-muted)" fontFamily="var(--font-mono)">kg CO₂e</text>
      </svg>
      <div className="pie-legend">
        {entries.map(([cat, val]) => (
          <div key={cat} className="legend-item">
            <div className="legend-dot" style={{ background: CATEGORY_COLORS[cat] }} />
            <span className="legend-name">{CATEGORY_ICONS[cat]} {cat}</span>
            <span className="legend-pct">{((val / total) * 100).toFixed(0)}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Dashboard({ user }) {
  const { logs } = useLogs(user.id);
  const twin = useMemo(() => buildCarbonTwin(logs), [logs]);

  const predictions = useMemo(() => {
    return predictFuture(twin.dailyValues, 7);
  }, [twin.dailyValues]);

  const recent = logs.slice(0, 8);

  const scoreColor = twin.avgDaily < 5 ? "var(--green-vivid)" : twin.avgDaily < 10 ? "var(--amber)" : "var(--red)";
  const scoreBadge = twin.avgDaily < 5 ? "badge-green" : twin.avgDaily < 10 ? "badge-amber" : "badge-red";
  const scoreLabel = twin.avgDaily < 5 ? "LOW IMPACT" : twin.avgDaily < 10 ? "MODERATE" : "HIGH IMPACT";

  return (
    <div>
      <div className="page-header">
        <div className="flex items-center justify-between">
          <div>
            <div className="page-title">Carbon Twin <span style={{ color: "var(--green-vivid)" }}>◈</span></div>
            <div className="page-subtitle">DIGITAL EMISSIONS PROFILE · {twin.logCount} ACTIVITY LOGS</div>
          </div>
          <div className={`badge ${scoreBadge}`} style={{ fontSize: 13, padding: "6px 14px" }}>{scoreLabel}</div>
        </div>
      </div>

      {/* Stat Grid */}
      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-label">Daily Average</div>
          <div className="stat-value" style={{ color: scoreColor }}>
            {twin.avgDaily}<span className="stat-unit">kg CO₂e</span>
          </div>
          <div className="stat-delta">
            <span className={twin.vsIndiaAvg > 0 ? "delta-up" : "delta-down"}>
              {twin.vsIndiaAvg > 0 ? "▲" : "▼"} {Math.abs(twin.vsIndiaAvg)}% vs India avg
            </span>
          </div>
        </div>

        <div className="stat-card amber">
          <div className="stat-label">Monthly Projection</div>
          <div className="stat-value">{twin.projectedMonthly}<span className="stat-unit">kg</span></div>
          <div className="stat-delta" style={{ color: "var(--text-muted)" }}>Based on 30-day trend</div>
        </div>

        <div className="stat-card blue">
          <div className="stat-label">Yearly Projection</div>
          <div className="stat-value">{(twin.projectedYearly / 1000).toFixed(2)}<span className="stat-unit">tonnes</span></div>
          <div className="stat-delta">
            <span className={twin.vsGlobalAvg > 0 ? "delta-up" : "delta-down"}>
              {twin.vsGlobalAvg > 0 ? "▲" : "▼"} {Math.abs(twin.vsGlobalAvg)}% vs global avg
            </span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-label">Dominant Source</div>
          <div className="stat-value" style={{ fontSize: 22, marginTop: 4 }}>
            {CATEGORY_ICONS[twin.dominantCategory]} {twin.dominantCategory || "—"}
          </div>
          <div className="stat-delta" style={{ color: "var(--text-muted)" }}>
            {twin.byCategory[twin.dominantCategory]?.toFixed(1)} kg CO₂e total
          </div>
        </div>
      </div>

      {/* Charts row */}
      <div className="grid-2-1 mb-24">
        <div className="card">
          <div className="card-title">Daily Emissions + 7-Day Forecast</div>
          <BarChart dailyValues={twin.dailyValues} predictions={predictions} />
        </div>
        <div className="card">
          <div className="card-title">Category Breakdown</div>
          <PieChart byCategory={twin.byCategory} />
        </div>
      </div>

      {/* Progress bars */}
      <div className="grid-2 mb-24">
        <div className="card">
          <div className="card-title">Emissions by Category</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {Object.entries(twin.byCategory).map(([cat, val]) => {
              const total = twin.totalEmissions || 1;
              const pct = (val / total) * 100;
              return (
                <div key={cat}>
                  <div className="flex justify-between mb-8">
                    <span style={{ fontSize: 13, fontWeight: 600 }}>{CATEGORY_ICONS[cat]} {cat}</span>
                    <span className="text-mono text-sm" style={{ color: CATEGORY_COLORS[cat] }}>{val.toFixed(1)} kg</span>
                  </div>
                  <div className="progress-bar">
                    <div className="progress-fill" style={{ width: `${pct}%`, background: `linear-gradient(90deg, ${CATEGORY_COLORS[cat]}88, ${CATEGORY_COLORS[cat]})` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="card">
          <div className="card-title">Recent Activity Feed</div>
          <div className="timeline">
            {recent.map((log) => (
              <div key={log.id} className="timeline-item">
                <div className="timeline-dot" style={{ background: CATEGORY_COLORS[log.category], borderColor: CATEGORY_COLORS[log.category] + "88" }} />
                <div className="timeline-content">
                  <div className="timeline-title">{CATEGORY_ICONS[log.category]} {(log.label || log.type).replace(/_/g, " ")}</div>
                  <div className="timeline-time">{log.date} · {log.amount} units</div>
                </div>
                <div className="timeline-val">{log.emission?.toFixed(2)} kg</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
