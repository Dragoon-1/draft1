import { useState } from "react";
import { useLogs } from "../hooks/useLogs";
import { EMISSION_FACTORS, calcEmission, CATEGORY_ICONS, CATEGORY_COLORS } from "../utils/emissionEngine";

const FORM_CONFIG = {
  transport: {
    label: "Transportation",
    unit: "km",
    unitLabel: "Distance (km)",
    types: {
      car_petrol: "Car – Petrol",
      car_diesel: "Car – Diesel",
      car_electric: "Car – Electric",
      motorcycle: "Motorcycle",
      bus: "Bus",
      train: "Train / Metro",
      flight_short: "Short-haul Flight",
      flight_long: "Long-haul Flight",
      bicycle: "Bicycle",
      walking: "Walking",
    },
  },
  energy: {
    label: "Energy",
    unit: "kWh",
    unitLabel: "Amount",
    unitOptions: { electricity: "kWh", natural_gas: "m³", lpg: "litres", coal: "kg", solar: "kWh", wind: "kWh" },
    types: {
      electricity: "Electricity",
      natural_gas: "Natural Gas",
      lpg: "LPG / Cooking Gas",
      coal: "Coal",
      solar: "Solar (lifecycle)",
      wind: "Wind (lifecycle)",
    },
  },
  food: {
    label: "Food",
    unit: "portions",
    unitLabel: "Servings / kg",
    types: {
      vegan_meal: "Vegan Meal",
      vegetarian_meal: "Vegetarian Meal",
      omnivore_meal: "Omnivore Meal",
      meat_heavy_meal: "Meat-heavy Meal",
      beef: "Beef (per kg)",
      chicken: "Chicken (per kg)",
      fish: "Fish (per kg)",
      dairy: "Dairy (per kg)",
      rice: "Rice (per kg)",
      vegetables: "Vegetables (per kg)",
    },
  },
  lifestyle: {
    label: "Lifestyle",
    unit: "units",
    unitLabel: "Quantity",
    unitOptions: { streaming: "hours", waste_landfill: "kg", waste_recycled: "kg", clothing_new: "items", electronics: "devices", online_purchase: "orders", hotel_night: "nights", office_day: "days", home_office: "days" },
    types: {
      clothing_new: "New Clothing (per item)",
      electronics: "Electronics (per device)",
      streaming: "Video Streaming",
      online_purchase: "Online Shopping",
      waste_recycled: "Waste – Recycled",
      waste_landfill: "Waste – Landfill",
      hotel_night: "Hotel Stay",
      office_day: "Office Day",
      home_office: "Home Office Day",
    },
  },
};

export default function ActivityForm({ user }) {
  const { logs, addLog } = useLogs(user.id);
  const [category, setCategory] = useState("transport");
  const [type, setType] = useState("car_petrol");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [lastEntry, setLastEntry] = useState(null);

  const config = FORM_CONFIG[category];
  const emission = amount ? calcEmission(category, type, parseFloat(amount)) : 0;

  const unitLabel =
    config.unitOptions?.[type] ||
    config.unit;

  const handleCategoryChange = (cat) => {
    setCategory(cat);
    setType(Object.keys(FORM_CONFIG[cat].types)[0]);
    setAmount("");
  };

  const handleSubmit = () => {
    if (!amount || isNaN(parseFloat(amount))) return;
    const entry = {
      category,
      type,
      amount: parseFloat(amount),
      emission,
      label: config.types[type],
      note,
    };
    const saved = addLog(entry);
    setLastEntry(saved);
    setSubmitted(true);
    setAmount("");
    setNote("");
    setTimeout(() => setSubmitted(false), 3000);
  };

  const todayLogs = logs.filter((l) => l.date === new Date().toISOString().split("T")[0]);
  const todayTotal = todayLogs.reduce((s, l) => s + (l.emission || 0), 0);

  return (
    <div>
      <div className="page-header">
        <div className="page-title">Log Activity</div>
        <div className="page-subtitle">ADD ACTIVITY DATA TO YOUR CARBON TWIN</div>
      </div>

      {/* Today summary */}
      <div className="stat-grid" style={{ gridTemplateColumns: "repeat(3, 1fr)", marginBottom: 28 }}>
        <div className="stat-card">
          <div className="stat-label">Today's Emissions</div>
          <div className="stat-value" style={{ fontSize: 28 }}>{todayTotal.toFixed(2)}<span className="stat-unit">kg CO₂e</span></div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Today's Entries</div>
          <div className="stat-value" style={{ fontSize: 28 }}>{todayLogs.length}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Current Entry</div>
          <div className="stat-value" style={{ fontSize: 28, color: emission > 5 ? "var(--amber)" : "var(--green-vivid)" }}>
            {emission.toFixed(3)}<span className="stat-unit">kg CO₂e</span>
          </div>
        </div>
      </div>

      <div className="grid-2-1">
        <div className="card">
          {/* Category Selector */}
          <div className="form-section">
            <div className="form-section-title">01 · Select Category</div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {Object.entries(FORM_CONFIG).map(([cat, cfg]) => (
                <button
                  key={cat}
                  className={`btn ${category === cat ? "btn-primary" : "btn-ghost"}`}
                  onClick={() => handleCategoryChange(cat)}
                  style={category === cat ? {} : { borderColor: CATEGORY_COLORS[cat] + "44", color: CATEGORY_COLORS[cat] }}
                >
                  {CATEGORY_ICONS[cat]} {cfg.label}
                </button>
              ))}
            </div>
          </div>

          {/* Type & Amount */}
          <div className="form-section">
            <div className="form-section-title">02 · Activity Details</div>
            <div className="form-grid">
              <div className="field">
                <label>Activity Type</label>
                <select value={type} onChange={(e) => setType(e.target.value)}>
                  {Object.entries(config.types).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Amount ({unitLabel})</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder={`e.g. ${category === "transport" ? "15" : category === "energy" ? "10" : "2"}`}
                />
              </div>
              <div className="field">
                <label>Note (optional)</label>
                <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. commute to office" />
              </div>
            </div>
          </div>

          {/* Emission preview */}
          {amount && (
            <div style={{
              padding: "16px 20px",
              background: "var(--bg-elevated)",
              borderRadius: 6,
              border: `1px solid ${emission > 10 ? "var(--red)" : emission > 5 ? "#a0730044" : "var(--border-accent)"}`,
              marginBottom: 20,
              fontFamily: "var(--font-mono)",
              fontSize: 13,
            }}>
              <span style={{ color: "var(--text-muted)" }}>Emission factor:</span>{" "}
              <span style={{ color: "var(--text-primary)" }}>{EMISSION_FACTORS[category]?.[type]} kg CO₂e/{unitLabel}</span>
              <span style={{ margin: "0 10px", color: "var(--border-mid)" }}>×</span>
              <span style={{ color: "var(--text-primary)" }}>{amount} {unitLabel}</span>
              <span style={{ margin: "0 10px", color: "var(--border-mid)" }}>=</span>
              <span style={{ color: emission > 10 ? "var(--red)" : emission > 5 ? "var(--amber)" : "var(--green-vivid)", fontWeight: 700, fontSize: 16 }}>
                {emission.toFixed(4)} kg CO₂e
              </span>
            </div>
          )}

          {submitted && (
            <div className="success-msg mb-16">
              ✓ Logged: {lastEntry?.emission.toFixed(3)} kg CO₂e from {lastEntry?.label}
            </div>
          )}

          <button className="btn btn-primary btn-lg" onClick={handleSubmit} disabled={!amount}>
            ⊕ Add to Carbon Twin
          </button>
        </div>

        {/* Today's log */}
        <div className="card">
          <div className="card-title">Today's Activity Log</div>
          {todayLogs.length === 0 ? (
            <div style={{ color: "var(--text-muted)", fontSize: 13, textAlign: "center", padding: "32px 0" }}>
              No activities logged today yet
            </div>
          ) : (
            <div className="timeline">
              {todayLogs.slice().reverse().map((log) => (
                <div key={log.id} className="timeline-item">
                  <div className="timeline-dot" style={{ background: CATEGORY_COLORS[log.category] }} />
                  <div className="timeline-content">
                    <div className="timeline-title">{log.label || log.type}</div>
                    <div className="timeline-time">{log.amount} {log.category === "transport" ? "km" : "units"}</div>
                    {log.note && <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 2 }}>{log.note}</div>}
                  </div>
                  <div className="timeline-val">{log.emission?.toFixed(3)} kg</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Emission factor reference */}
      <div className="card mt-24">
        <div className="card-title">Emission Factor Reference · {config.label}</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 8 }}>
          {Object.entries(EMISSION_FACTORS[category] || {}).map(([k, v]) => (
            <div key={k} style={{ display: "flex", justifyContent: "space-between", padding: "8px 12px", background: "var(--bg-elevated)", borderRadius: 4, fontSize: 12 }}>
              <span style={{ color: "var(--text-secondary)" }}>{k.replace(/_/g, " ")}</span>
              <span style={{ fontFamily: "var(--font-mono)", color: "var(--green-vivid)" }}>{v} kg/{config.unit}</span>
            </div>
          ))}
        </div>
        <div style={{ marginTop: 12, fontSize: 11, color: "var(--text-muted)", fontFamily: "var(--font-mono)" }}>
          Sources: EPA GHG Emission Factors Hub, IPCC AR6, GHG Protocol, India MoEFCC
        </div>
      </div>
    </div>
  );
}
