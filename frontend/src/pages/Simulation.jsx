import { useMemo, useState } from "react";
import { useLogs } from "../hooks/useLogs";
import { buildCarbonTwin, simulateWhatIf, CATEGORY_COLORS, CATEGORY_ICONS } from "../utils/emissionEngine";

const SCENARIOS = [
  {
    name: "Green Commuter",
    desc: "Switch to public transport & reduce driving",
    icon: "🚌",
    adjustments: { transport: -60, energy: 0, food: 0, lifestyle: 0 },
  },
  {
    name: "Plant-Based Diet",
    desc: "Shift to vegetarian/vegan eating habits",
    icon: "🥗",
    adjustments: { transport: 0, energy: 0, food: -50, lifestyle: 0 },
  },
  {
    name: "Solar Home",
    desc: "Install solar panels, switch to renewables",
    icon: "☀️",
    adjustments: { transport: 0, energy: -75, food: 0, lifestyle: 0 },
  },
  {
    name: "Minimal Lifestyle",
    desc: "Cut consumption, recycle, reduce waste",
    icon: "♻️",
    adjustments: { transport: 0, energy: 0, food: 0, lifestyle: -50 },
  },
  {
    name: "Full Green Transition",
    desc: "All categories optimized for sustainability",
    icon: "🌍",
    adjustments: { transport: -60, energy: -75, food: -50, lifestyle: -40 },
  },
];

function ComparisonBar({ label, original, simulated, max }) {
  const origPct = (original / max) * 100;
  const simPct = (simulated / max) * 100;
  const saving = original - simulated;
  const savingPct = original > 0 ? ((saving / original) * 100).toFixed(0) : 0;

  return (
    <div style={{ marginBottom: 16 }}>
      <div className="flex justify-between mb-8">
        <span style={{ fontSize: 13, fontWeight: 600 }}>{CATEGORY_ICONS[label]} {label}</span>
        <span style={{ fontSize: 11, fontFamily: "var(--font-mono)", color: saving >= 0 ? "var(--green-vivid)" : "var(--red)" }}>
          {saving >= 0 ? "-" : "+"}{Math.abs(saving).toFixed(2)} kg ({savingPct}%)
        </span>
      </div>
      <div style={{ position: "relative", marginBottom: 4 }}>
        <div style={{ height: 8, background: "var(--bg-elevated)", borderRadius: 4, overflow: "hidden" }}>
          <div style={{ width: `${origPct}%`, height: "100%", background: `${CATEGORY_COLORS[label]}44`, borderRadius: 4 }} />
        </div>
        <div style={{ height: 8, marginTop: 3, background: "var(--bg-elevated)", borderRadius: 4, overflow: "hidden" }}>
          <div style={{ width: `${simPct}%`, height: "100%", background: CATEGORY_COLORS[label], borderRadius: 4, transition: "width 0.6s ease" }} />
        </div>
      </div>
      <div className="flex justify-between">
        <span style={{ fontSize: 10, color: "var(--text-muted)" }}>Current: {original.toFixed(2)}</span>
        <span style={{ fontSize: 10, color: "var(--text-muted)" }}>Simulated: {simulated.toFixed(2)}</span>
      </div>
    </div>
  );
}

export default function Simulation({ user }) {
  const { logs } = useLogs(user.id);
  const twin = useMemo(() => buildCarbonTwin(logs), [logs]);

  const [adjustments, setAdjustments] = useState({ transport: 0, energy: 0, food: 0, lifestyle: 0 });
  const [activeScenario, setActiveScenario] = useState(null);

  const result = useMemo(() => simulateWhatIf(twin, adjustments), [twin, adjustments]);

  const applyScenario = (scenario) => {
    setAdjustments({ ...{ transport: 0, energy: 0, food: 0, lifestyle: 0 }, ...scenario.adjustments });
    setActiveScenario(scenario.name);
  };

  const reset = () => {
    setAdjustments({ transport: 0, energy: 0, food: 0, lifestyle: 0 });
    setActiveScenario(null);
  };

  const categories = ["transport", "energy", "food", "lifestyle"];
  const maxVal = Math.max(...categories.map((c) => twin.byCategory[c] || 0), 1);

  return (
    <div>
      <div className="page-header">
        <div className="page-title">What-If Simulator</div>
        <div className="page-subtitle">SCENARIO-BASED EMISSION PROJECTION ENGINE</div>
      </div>

      {/* Result banner */}
      <div style={{
        padding: "20px 24px",
        background: result.saving > 0 ? "var(--green-dim)" : "rgba(255,69,69,0.08)",
        border: `1px solid ${result.saving > 0 ? "var(--green-mid)" : "rgba(255,69,69,0.3)"}`,
        borderRadius: 8,
        marginBottom: 28,
        display: "flex",
        alignItems: "center",
        gap: 24,
        flexWrap: "wrap",
      }}>
        <div>
          <div style={{ fontSize: 11, fontFamily: "var(--font-mono)", color: "var(--text-muted)", marginBottom: 4, letterSpacing: "0.08em" }}>SIMULATED TOTAL</div>
          <div style={{ fontSize: 36, fontWeight: 800, color: result.saving > 0 ? "var(--green-vivid)" : "var(--red)", letterSpacing: "-0.02em" }}>
            {result.newTotal.toFixed(2)} <span style={{ fontSize: 14, fontWeight: 400, color: "var(--text-muted)" }}>kg CO₂e</span>
          </div>
          <div style={{ fontSize: 12, fontFamily: "var(--font-mono)", color: "var(--text-muted)", marginTop: 4 }}>
            vs current {twin.totalEmissions.toFixed(2)} kg CO₂e
          </div>
        </div>
        <div style={{ borderLeft: "1px solid var(--border-mid)", paddingLeft: 24 }}>
          <div style={{ fontSize: 11, fontFamily: "var(--font-mono)", color: "var(--text-muted)", marginBottom: 4 }}>SAVINGS</div>
          <div style={{ fontSize: 28, fontWeight: 800, color: result.saving > 0 ? "var(--green-vivid)" : "var(--red)" }}>
            {result.saving > 0 ? "-" : "+"}{Math.abs(result.saving).toFixed(2)} kg
          </div>
          <div style={{ fontSize: 12, fontFamily: "var(--font-mono)", color: "var(--text-muted)", marginTop: 4 }}>
            {result.savingPct}% {result.saving >= 0 ? "reduction" : "increase"}
          </div>
        </div>
        <div style={{ borderLeft: "1px solid var(--border-mid)", paddingLeft: 24 }}>
          <div style={{ fontSize: 11, fontFamily: "var(--font-mono)", color: "var(--text-muted)", marginBottom: 4 }}>YEARLY IMPACT</div>
          <div style={{ fontSize: 24, fontWeight: 800, color: result.saving > 0 ? "var(--green-vivid)" : "var(--red)" }}>
            {((twin.projectedYearly - result.newProjectedYearly) / 1000).toFixed(2)} t
          </div>
          <div style={{ fontSize: 12, fontFamily: "var(--font-mono)", color: "var(--text-muted)" }}>CO₂e saved/yr</div>
        </div>
        {activeScenario && (
          <div style={{ marginLeft: "auto" }}>
            <div className="badge badge-green" style={{ fontSize: 12, padding: "6px 12px" }}>{activeScenario}</div>
          </div>
        )}
      </div>

      <div className="grid-2-1">
        <div>
          {/* Sliders */}
          <div className="card mb-20">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
              <div className="card-title" style={{ margin: 0 }}>Manual Adjustments</div>
              <button className="btn btn-ghost btn-sm" onClick={reset}>Reset</button>
            </div>
            {categories.map((cat) => (
              <div key={cat} style={{ marginBottom: 24 }}>
                <div className="range-wrap">
                  <div className="range-header">
                    <span style={{ fontSize: 13, fontWeight: 600 }}>{CATEGORY_ICONS[cat]} {cat}</span>
                    <span className="range-val" style={{ color: adjustments[cat] < 0 ? "var(--green-vivid)" : adjustments[cat] > 0 ? "var(--red)" : "var(--text-muted)" }}>
                      {adjustments[cat] >= 0 ? "+" : ""}{adjustments[cat]}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-100}
                    max={50}
                    step={5}
                    value={adjustments[cat]}
                    onChange={(e) => {
                      setActiveScenario(null);
                      setAdjustments((prev) => ({ ...prev, [cat]: Number(e.target.value) }));
                    }}
                    style={{
                      background: adjustments[cat] < 0
                        ? `linear-gradient(to right, var(--green-dim) ${((adjustments[cat] + 100) / 150) * 100}%, var(--bg-elevated) ${((adjustments[cat] + 100) / 150) * 100}%)`
                        : `linear-gradient(to right, var(--bg-elevated) ${((0 + 100) / 150) * 100}%, rgba(255,69,69,0.3) ${((adjustments[cat] + 100) / 150) * 100}%, var(--bg-elevated) ${((adjustments[cat] + 100) / 150) * 100}%)`,
                    }}
                  />
                  <div className="flex justify-between" style={{ fontSize: 10, color: "var(--text-muted)", fontFamily: "var(--font-mono)" }}>
                    <span>−100% (eliminate)</span><span>0%</span><span>+50% (increase)</span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Comparison bars */}
          <div className="card">
            <div className="card-title">Before vs After Comparison</div>
            {categories.map((cat) => (
              twin.byCategory[cat] !== undefined && (
                <ComparisonBar
                  key={cat}
                  label={cat}
                  original={twin.byCategory[cat] || 0}
                  simulated={result.newByCategory[cat] || 0}
                  max={maxVal}
                />
              )
            ))}
          </div>
        </div>

        {/* Preset Scenarios */}
        <div>
          <div className="card">
            <div className="card-title">Preset Scenarios</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {SCENARIOS.map((scenario) => (
                <button
                  key={scenario.name}
                  onClick={() => applyScenario(scenario)}
                  style={{
                    padding: "14px 16px",
                    background: activeScenario === scenario.name ? "var(--green-dim)" : "var(--bg-elevated)",
                    border: `1px solid ${activeScenario === scenario.name ? "var(--green-mid)" : "var(--border)"}`,
                    borderRadius: 6,
                    cursor: "pointer",
                    textAlign: "left",
                    transition: "all 0.15s ease",
                    color: "inherit",
                    fontFamily: "inherit",
                  }}
                >
                  <div style={{ fontSize: 20, marginBottom: 4 }}>{scenario.icon}</div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: activeScenario === scenario.name ? "var(--green-vivid)" : "var(--text-primary)", marginBottom: 4 }}>
                    {scenario.name}
                  </div>
                  <div style={{ fontSize: 11, color: "var(--text-muted)" }}>{scenario.desc}</div>
                  <div style={{ display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap" }}>
                    {Object.entries(scenario.adjustments).filter(([, v]) => v !== 0).map(([cat, val]) => (
                      <span key={cat} style={{ fontSize: 10, padding: "2px 6px", background: "var(--bg-card)", borderRadius: 3, fontFamily: "var(--font-mono)", color: val < 0 ? "var(--green-vivid)" : "var(--red)" }}>
                        {cat} {val > 0 ? "+" : ""}{val}%
                      </span>
                    ))}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
