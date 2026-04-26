import { useMemo, useState } from "react";
import { useLogs } from "../hooks/useLogs";
import { buildCarbonTwin, predictFuture, linearRegression } from "../utils/emissionEngine";

function LineChart({ historical, predicted }) {
  const allVals = [...historical.map((d) => d.value), ...predicted.map((d) => d.value)];
  const max = Math.max(...allVals, 1);
  const min = Math.min(...allVals, 0);
  const range = max - min || 1;

  const W = 600, H = 200, PAD = { top: 20, right: 20, bottom: 24, left: 40 };
  const chartW = W - PAD.left - PAD.right;
  const chartH = H - PAD.top - PAD.bottom;

  const totalPoints = historical.length + predicted.length;
  const xStep = chartW / (totalPoints - 1 || 1);

  const toX = (i) => PAD.left + i * xStep;
  const toY = (v) => PAD.top + chartH - ((v - min) / range) * chartH;

  const histPath = historical.map((d, i) => `${i === 0 ? "M" : "L"} ${toX(i)} ${toY(d.value)}`).join(" ");
  const predPath = predicted.map((d, i) => {
    const gi = historical.length + i;
    return `${gi === historical.length ? `M ${toX(historical.length - 1)} ${toY(historical[historical.length - 1]?.value || 0)} L` : "L"} ${toX(gi)} ${toY(d.value)}`;
  }).join(" ");

  const gridLines = [0, 0.25, 0.5, 0.75, 1].map((f) => min + f * range);

  return (
    <div style={{ overflowX: "auto" }}>
      <svg width="100%" viewBox={`0 0 ${W} ${H}`} style={{ minWidth: 400 }}>
        {/* Grid */}
        {gridLines.map((v, i) => (
          <g key={i}>
            <line x1={PAD.left} y1={toY(v)} x2={W - PAD.right} y2={toY(v)} stroke="var(--border)" strokeWidth="1" strokeDasharray="4,4" />
            <text x={PAD.left - 4} y={toY(v) + 4} textAnchor="end" fontSize="9" fill="var(--text-muted)" fontFamily="var(--font-mono)">{v.toFixed(1)}</text>
          </g>
        ))}

        {/* Historical line */}
        <path d={histPath} fill="none" stroke="var(--green-vivid)" strokeWidth="2" />

        {/* Prediction line */}
        {predicted.length > 0 && (
          <path d={predPath} fill="none" stroke="var(--green-vivid)" strokeWidth="2" strokeDasharray="6,4" opacity="0.6" />
        )}

        {/* Dots - historical */}
        {historical.map((d, i) => (
          <circle key={i} cx={toX(i)} cy={toY(d.value)} r="3" fill="var(--green-vivid)" opacity="0.8">
            <title>{d.date}: {d.value.toFixed(3)}</title>
          </circle>
        ))}

        {/* Dots - predicted */}
        {predicted.map((d, i) => (
          <circle key={i} cx={toX(historical.length + i)} cy={toY(d.value)} r="3" fill="none" stroke="var(--green-vivid)" strokeWidth="2">
            <title>Predicted day {i + 1}: {d.value.toFixed(3)}</title>
          </circle>
        ))}

        {/* Prediction zone */}
        {predicted.length > 0 && (
          <rect
            x={toX(historical.length - 1)}
            y={PAD.top}
            width={toX(historical.length + predicted.length - 1) - toX(historical.length - 1)}
            height={chartH}
            fill="var(--green-vivid)"
            opacity="0.03"
          />
        )}

        {/* X axis labels */}
        {historical.filter((_, i) => i % Math.ceil(historical.length / 7) === 0).map((d, i, arr) => {
          const origIdx = historical.findIndex((h) => h.date === d.date);
          return (
            <text key={i} x={toX(origIdx)} y={H - 4} textAnchor="middle" fontSize="9" fill="var(--text-muted)" fontFamily="var(--font-mono)">
              {d.date?.slice(5)}
            </text>
          );
        })}
      </svg>
    </div>
  );
}

function MetricCard({ label, value, unit, note, color = "var(--text-primary)" }) {
  return (
    <div className="stat-card">
      <div className="stat-label">{label}</div>
      <div className="stat-value" style={{ color, fontSize: 26 }}>{value}<span className="stat-unit">{unit}</span></div>
      {note && <div className="stat-delta" style={{ color: "var(--text-muted)" }}>{note}</div>}
    </div>
  );
}

export default function Predictions({ user }) {
  const { logs } = useLogs(user.id);
  const [horizon, setHorizon] = useState(30);

  const twin = useMemo(() => buildCarbonTwin(logs), [logs]);

  const { fitted, future } = useMemo(() => {
    const dv = twin.dailyValues;
    if (dv.length < 2) return { fitted: dv, future: [] };
    const fitted = linearRegression(dv);
    const future = predictFuture(dv, horizon);
    return { fitted, future };
  }, [twin.dailyValues, horizon]);

  // Weekly / monthly / yearly predictions
  const avgPred = future.length ? future.reduce((s, d) => s + d.value, 0) / future.length : twin.avgDaily;
  const weeklyPred = (avgPred * 7).toFixed(2);
  const monthlyPred = (avgPred * 30).toFixed(2);
  const yearlyPred = (avgPred * 365 / 1000).toFixed(3);

  // MAE between actual and fitted
  const mae = fitted.length > 1
    ? (fitted.reduce((s, d) => s + Math.abs(d.value - d.predicted), 0) / fitted.length).toFixed(4)
    : "N/A";

  const rmse = fitted.length > 1
    ? Math.sqrt(fitted.reduce((s, d) => s + Math.pow(d.value - d.predicted, 2), 0) / fitted.length).toFixed(4)
    : "N/A";

  // Trend direction
  const trend = future.length >= 2
    ? future[future.length - 1].value - future[0].value
    : 0;
  const trendLabel = trend > 0.5 ? "📈 Rising" : trend < -0.5 ? "📉 Falling" : "→ Stable";
  const trendColor = trend > 0.5 ? "var(--red)" : trend < -0.5 ? "var(--green-vivid)" : "var(--amber)";

  return (
    <div>
      <div className="page-header">
        <div className="page-title">Predictions</div>
        <div className="page-subtitle">ML-POWERED EMISSION FORECASTING · LINEAR REGRESSION + TREND ANALYSIS</div>
      </div>

      <div className="stat-grid">
        <MetricCard label="7-Day Forecast" value={weeklyPred} unit="kg CO₂e" note="Projected weekly total" />
        <MetricCard label="30-Day Forecast" value={monthlyPred} unit="kg CO₂e" note="Projected monthly total" color="var(--amber)" />
        <MetricCard label="Annual Projection" value={yearlyPred} unit="tonnes CO₂e" note="Projected yearly total" color="var(--blue)" />
        <div className="stat-card">
          <div className="stat-label">Emission Trend</div>
          <div className="stat-value" style={{ color: trendColor, fontSize: 20, marginTop: 8 }}>{trendLabel}</div>
          <div className="stat-delta">{Math.abs(trend).toFixed(3)} kg/day slope</div>
        </div>
      </div>

      {/* Forecast horizon selector */}
      <div className="card mb-24">
        <div className="card-title">Forecast Horizon</div>
        <div className="range-wrap">
          <div className="range-header">
            <label style={{ fontSize: 13, color: "var(--text-secondary)" }}>Days to predict</label>
            <span className="range-val">{horizon} days</span>
          </div>
          <input type="range" min={7} max={90} step={1} value={horizon} onChange={(e) => setHorizon(Number(e.target.value))} />
          <div className="flex" style={{ justifyContent: "space-between", marginTop: 4 }}>
            {[7, 14, 30, 60, 90].map((d) => (
              <button key={d} className="btn btn-ghost btn-sm" onClick={() => setHorizon(d)}
                style={horizon === d ? { borderColor: "var(--green-vivid)", color: "var(--green-vivid)" } : {}}>
                {d}d
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Chart */}
      <div className="card mb-24">
        <div className="card-title">Emission Trend + Forecast ({horizon}-day horizon)</div>
        <LineChart historical={twin.dailyValues} predicted={future} />
        <div style={{ display: "flex", gap: 16, marginTop: 12 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, color: "var(--text-muted)" }}>
            <div style={{ width: 24, height: 2, background: "var(--green-vivid)" }} /> Actual
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, color: "var(--text-muted)" }}>
            <div style={{ width: 24, height: 2, background: "var(--green-vivid)", opacity: 0.5, borderTop: "2px dashed var(--green-vivid)" }} /> Predicted
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, color: "var(--text-muted)", marginLeft: "auto" }}>
            <span style={{ fontFamily: "var(--font-mono)" }}>MAE: {mae} kg</span>
            <span style={{ color: "var(--border-mid)" }}>|</span>
            <span style={{ fontFamily: "var(--font-mono)" }}>RMSE: {rmse} kg</span>
          </div>
        </div>
      </div>

      {/* Model info & future table */}
      <div className="grid-2">
        <div className="card">
          <div className="card-title">Model Performance</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {[
              { label: "Model Type", value: "Linear Regression (OLS)", tag: "baseline" },
              { label: "Training Points", value: `${twin.dailyValues.length} days` },
              { label: "MAE", value: `${mae} kg CO₂e`, note: "Mean Absolute Error" },
              { label: "RMSE", value: `${rmse} kg CO₂e`, note: "Root Mean Square Error" },
              { label: "Avg Prediction", value: `${avgPred.toFixed(3)} kg/day` },
              { label: "Data Quality", value: twin.dailyValues.length >= 14 ? "Good" : "Needs more data", color: twin.dailyValues.length >= 14 ? "var(--green-vivid)" : "var(--amber)" },
            ].map((item, i) => (
              <div key={i} style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid var(--border)", alignItems: "center" }}>
                <span style={{ fontSize: 12, color: "var(--text-muted)" }}>{item.label}</span>
                <span style={{ fontSize: 13, fontFamily: "var(--font-mono)", color: item.color || "var(--text-primary)", fontWeight: 600 }}>
                  {item.value}
                  {item.tag && <span className="badge badge-green" style={{ marginLeft: 8, fontSize: 9 }}>{item.tag}</span>}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="card-title">Prediction Table (Next {Math.min(14, horizon)} Days)</div>
          <div style={{ overflowY: "auto", maxHeight: 320 }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12, fontFamily: "var(--font-mono)" }}>
              <thead>
                <tr style={{ borderBottom: "1px solid var(--border-mid)" }}>
                  <th style={{ padding: "6px 0", textAlign: "left", color: "var(--text-muted)", fontWeight: 700 }}>Day</th>
                  <th style={{ padding: "6px 0", textAlign: "right", color: "var(--text-muted)" }}>kg CO₂e</th>
                  <th style={{ padding: "6px 0", textAlign: "right", color: "var(--text-muted)" }}>Level</th>
                </tr>
              </thead>
              <tbody>
                {future.slice(0, 14).map((d, i) => {
                  const level = d.value < 8 ? { label: "Low", color: "var(--green-vivid)" }
                    : d.value < 15 ? { label: "Mid", color: "var(--amber)" }
                    : { label: "High", color: "var(--red)" };
                  return (
                    <tr key={i} style={{ borderBottom: "1px solid var(--border)" }}>
                      <td style={{ padding: "7px 0", color: "var(--text-secondary)" }}>Day +{i + 1}</td>
                      <td style={{ padding: "7px 0", textAlign: "right", color: "var(--text-primary)" }}>{d.value.toFixed(3)}</td>
                      <td style={{ padding: "7px 0", textAlign: "right", color: level.color }}>{level.label}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="card mt-24">
        <div className="card-title">ML Roadmap — Production Enhancements</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 12, marginTop: 8 }}>
          {[
            { model: "ARIMA", desc: "Seasonal & time-series patterns", status: "planned" },
            { model: "LSTM Neural Net", desc: "Long-term dependency learning", status: "planned" },
            { model: "XGBoost", desc: "Feature-rich non-linear regression", status: "planned" },
            { model: "Anomaly Detection", desc: "Flag unusual emission spikes", status: "planned" },
          ].map((m) => (
            <div key={m.model} style={{ padding: "12px 14px", background: "var(--bg-elevated)", borderRadius: 6, border: "1px solid var(--border)" }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: "var(--text-primary)", marginBottom: 4 }}>{m.model}</div>
              <div style={{ fontSize: 11, color: "var(--text-muted)" }}>{m.desc}</div>
              <span className="badge badge-amber" style={{ marginTop: 8, fontSize: 9 }}>{m.status}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
