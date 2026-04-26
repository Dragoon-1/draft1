/**
 * Carbon Twin — Express Backend
 * REST API for activity tracking, emission calculation, and ML predictions
 */

const express = require("express");
const cors = require("cors");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");

const app = express();
app.use(express.json());
app.use(cors({ origin: ["http://localhost:3000", "http://localhost:5173"] }));

const JWT_SECRET = process.env.JWT_SECRET || "carbon-twin-secret-key-change-in-production";
const PORT = process.env.PORT || 5000;

// ── In-memory store (replace with MongoDB/PostgreSQL in production) ──
const db = {
  users: new Map(),      // email → { id, name, email, passwordHash }
  activities: new Map(), // userId → activity[]
  twins: new Map(),      // userId → CarbonTwin
};

// ── Emission Factors (EPA/IPCC/GHG Protocol) ──
const EMISSION_FACTORS = {
  transport: {
    car_petrol: 0.192, car_diesel: 0.171, car_electric: 0.053,
    motorcycle: 0.116, bus: 0.089, train: 0.041,
    flight_short: 0.255, flight_long: 0.195, bicycle: 0.0, walking: 0.0,
  },
  energy: {
    electricity: 0.233, natural_gas: 2.204, lpg: 1.630,
    coal: 2.420, solar: 0.041, wind: 0.011,
  },
  food: {
    beef: 27.0, lamb: 39.2, pork: 12.1, chicken: 6.9, fish: 6.1,
    dairy: 3.2, eggs: 4.8, rice: 2.7, vegetables: 2.0, fruits: 1.1,
    legumes: 0.9, vegan_meal: 1.5, vegetarian_meal: 2.5,
    omnivore_meal: 5.0, meat_heavy_meal: 7.5,
  },
  lifestyle: {
    clothing_new: 8.0, electronics: 200.0, streaming: 0.036,
    online_purchase: 2.0, waste_recycled: 0.5, waste_landfill: 2.1,
    hotel_night: 28.0, office_day: 4.5, home_office: 1.5,
  },
};

// ── Middleware ──
function authMiddleware(req, res, next) {
  const auth = req.headers.authorization;
  if (!auth?.startsWith("Bearer ")) return res.status(401).json({ error: "Unauthorized" });
  try {
    req.user = jwt.verify(auth.slice(7), JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: "Invalid token" });
  }
}

function calcEmission(category, type, amount) {
  const factor = EMISSION_FACTORS[category]?.[type] ?? 0;
  return parseFloat((factor * amount).toFixed(4));
}

// ── Auth Routes ──
app.post("/api/auth/register", async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password)
    return res.status(400).json({ error: "All fields required" });
  if (db.users.has(email))
    return res.status(409).json({ error: "Email already registered" });

  const passwordHash = await bcrypt.hash(password, 10);
  const id = `user_${Date.now()}`;
  const user = { id, name, email, passwordHash, createdAt: new Date().toISOString() };
  db.users.set(email, user);
  db.activities.set(id, []);

  const token = jwt.sign({ id, email, name }, JWT_SECRET, { expiresIn: "7d" });
  res.json({ token, user: { id, name, email } });
});

app.post("/api/auth/login", async (req, res) => {
  const { email, password } = req.body;
  const user = db.users.get(email);
  if (!user) return res.status(401).json({ error: "Invalid credentials" });

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) return res.status(401).json({ error: "Invalid credentials" });

  const token = jwt.sign({ id: user.id, email, name: user.name }, JWT_SECRET, { expiresIn: "7d" });
  res.json({ token, user: { id: user.id, name: user.name, email } });
});

// ── Activity Routes ──
app.post("/api/add-activity", authMiddleware, (req, res) => {
  const { category, type, amount, note } = req.body;
  if (!category || !type || amount == null)
    return res.status(400).json({ error: "category, type, amount required" });

  const emission = calcEmission(category, type, parseFloat(amount));
  const activity = {
    id: `act_${Date.now()}`,
    userId: req.user.id,
    category, type, amount: parseFloat(amount), emission, note,
    label: type.replace(/_/g, " "),
    date: new Date().toISOString().split("T")[0],
    timestamp: new Date().toISOString(),
  };

  const userLogs = db.activities.get(req.user.id) || [];
  userLogs.unshift(activity);
  db.activities.set(req.user.id, userLogs);

  // Update twin
  updateTwin(req.user.id, userLogs);

  res.json({ success: true, activity, twin: db.twins.get(req.user.id) });
});

app.get("/api/get-emissions", authMiddleware, (req, res) => {
  const { from, to, category, limit = 100 } = req.query;
  let logs = db.activities.get(req.user.id) || [];

  if (from) logs = logs.filter((l) => l.date >= from);
  if (to)   logs = logs.filter((l) => l.date <= to);
  if (category) logs = logs.filter((l) => l.category === category);

  const twin = db.twins.get(req.user.id) || {};
  res.json({ logs: logs.slice(0, parseInt(limit)), twin, total: logs.length });
});

// ── Prediction Route ──
app.get("/api/predict", authMiddleware, (req, res) => {
  const { horizon = 30 } = req.query;
  const logs = db.activities.get(req.user.id) || [];
  const twin = db.twins.get(req.user.id);

  if (!twin || twin.dailyValues.length < 2) {
    return res.json({ predictions: [], message: "Not enough data for predictions" });
  }

  const { slope, intercept } = getLinearTrend(twin.dailyValues);
  const n = twin.dailyValues.length;
  const predictions = [];

  for (let i = 0; i < parseInt(horizon); i++) {
    predictions.push({
      day: i + 1,
      value: Math.max(0, parseFloat((slope * (n + i) + intercept).toFixed(3))),
      predicted: true,
    });
  }

  const avgPred = predictions.reduce((s, p) => s + p.value, 0) / predictions.length;
  const mae = twin.dailyValues.length > 1 ? calcMAE(twin.dailyValues, slope, intercept) : null;
  const rmse = twin.dailyValues.length > 1 ? calcRMSE(twin.dailyValues, slope, intercept) : null;

  res.json({
    predictions,
    weeklyForecast: parseFloat((avgPred * 7).toFixed(2)),
    monthlyForecast: parseFloat((avgPred * 30).toFixed(2)),
    yearlyForecast: parseFloat((avgPred * 365).toFixed(2)),
    trend: slope > 0 ? "rising" : slope < 0 ? "falling" : "stable",
    slope: parseFloat(slope.toFixed(5)),
    metrics: { mae, rmse },
  });
});

// ── Recommendation Route ──
app.get("/api/recommend", authMiddleware, (req, res) => {
  const logs = db.activities.get(req.user.id) || [];
  const twin = db.twins.get(req.user.id);

  if (!twin) return res.json({ recommendations: [] });

  const recs = generateRecommendations(twin);
  res.json({ recommendations: recs, twin });
});

// ── What-If Simulation ──
app.post("/api/simulate", authMiddleware, (req, res) => {
  const { adjustments } = req.body;
  const twin = db.twins.get(req.user.id);
  if (!twin) return res.status(404).json({ error: "No twin found" });

  const result = simulateWhatIf(twin, adjustments || {});
  res.json(result);
});

// ── Emission Factors Reference ──
app.get("/api/emission-factors", (req, res) => {
  res.json(EMISSION_FACTORS);
});

// ── Health Check ──
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", version: "1.0.0", timestamp: new Date().toISOString() });
});

// ── Helper Functions ──
function updateTwin(userId, logs) {
  const total = logs.reduce((s, l) => s + (l.emission || 0), 0);
  const byCategory = {};
  const byDate = {};

  logs.forEach((l) => {
    byCategory[l.category] = (byCategory[l.category] || 0) + l.emission;
    byDate[l.date] = (byDate[l.date] || 0) + l.emission;
  });

  const dailyValues = Object.entries(byDate)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, value]) => ({ date, value }));

  const avgDaily = dailyValues.length
    ? dailyValues.reduce((s, d) => s + d.value, 0) / dailyValues.length : 0;

  db.twins.set(userId, {
    totalEmissions: parseFloat(total.toFixed(2)),
    byCategory,
    byDate,
    dailyValues,
    avgDaily: parseFloat(avgDaily.toFixed(2)),
    projectedMonthly: parseFloat((avgDaily * 30).toFixed(2)),
    projectedYearly:  parseFloat((avgDaily * 365).toFixed(2)),
    dominantCategory: Object.entries(byCategory).sort(([, a], [, b]) => b - a)[0]?.[0],
    logCount: logs.length,
    lastUpdated: new Date().toISOString(),
  });
}

function getLinearTrend(dataPoints) {
  const n = dataPoints.length;
  if (n < 2) return { slope: 0, intercept: dataPoints[0]?.value || 0 };
  let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0;
  dataPoints.forEach((d, i) => {
    sumX += i; sumY += d.value; sumXY += i * d.value; sumX2 += i * i;
  });
  const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
  const intercept = (sumY - slope * sumX) / n;
  return { slope, intercept };
}

function calcMAE(data, slope, intercept) {
  const errors = data.map((d, i) => Math.abs(d.value - (slope * i + intercept)));
  return parseFloat((errors.reduce((a, b) => a + b, 0) / errors.length).toFixed(4));
}

function calcRMSE(data, slope, intercept) {
  const mse = data.reduce((s, d, i) => s + Math.pow(d.value - (slope * i + intercept), 2), 0) / data.length;
  return parseFloat(Math.sqrt(mse).toFixed(4));
}

function generateRecommendations(twin) {
  const recs = [];
  const { byCategory, totalEmissions: total } = twin;
  const t = total || 1;

  const transport = byCategory.transport || 0;
  const energy    = byCategory.energy    || 0;
  const food      = byCategory.food      || 0;
  const lifestyle = byCategory.lifestyle || 0;

  if (transport / t > 0.35) {
    recs.push({ category: "transport", priority: "high", icon: "🚌", title: "Switch to Public Transport",
      desc: "Transport is your top emission source. 3x bus/week cuts this category by ~30%.",
      impact: `Save ~${(transport * 0.3).toFixed(1)} kg CO₂e/day`, saving_pct: 30 });
  }
  if (energy / t > 0.25) {
    recs.push({ category: "energy", priority: "high", icon: "☀️", title: "Transition to Solar Energy",
      desc: "Solar can cut home electricity emissions by 80%. Consider rooftop installation.",
      impact: `Save ~${(energy * 0.8).toFixed(1)} kg CO₂e/day`, saving_pct: 80 });
  }
  if (food / t > 0.25) {
    recs.push({ category: "food", priority: "high", icon: "🥗", title: "Reduce Animal Products",
      desc: "Beef produces 27kg CO₂e per kg. Two fewer beef meals/week saves significantly.",
      impact: `Save ~${(food * 0.35).toFixed(1)} kg CO₂e/day`, saving_pct: 35 });
  }
  recs.push({ category: "transport", priority: "medium", icon: "🚴", title: "Cycle Short Distances",
    desc: "Trips under 5km by bike eliminate transport emissions for those journeys.",
    impact: "Save 0.5–2.0 kg CO₂e per trip replaced", saving_pct: 15 });
  recs.push({ category: "lifestyle", priority: "low", icon: "♻️", title: "Improve Recycling Rate",
    desc: "Recycling and composting reduces landfill emissions significantly.",
    impact: "Save up to 1.5 kg CO₂e/day", saving_pct: 20 });

  return recs.sort((a, b) =>
    ["high", "medium", "low"].indexOf(a.priority) - ["high", "medium", "low"].indexOf(b.priority)
  );
}

function simulateWhatIf(twin, adjustments) {
  const { byCategory, totalEmissions } = twin;
  let newTotal = 0;
  const newByCategory = {};

  Object.entries(byCategory).forEach(([cat, val]) => {
    const adj = adjustments[cat] || 0;
    const newVal = Math.max(0, val * (1 + adj / 100));
    newByCategory[cat] = parseFloat(newVal.toFixed(3));
    newTotal += newVal;
  });

  const saving = totalEmissions - newTotal;
  return {
    newTotal: parseFloat(newTotal.toFixed(3)),
    newByCategory,
    saving: parseFloat(saving.toFixed(3)),
    savingPct: totalEmissions > 0 ? ((saving / totalEmissions) * 100).toFixed(1) : "0",
    newProjectedYearly: parseFloat((newTotal * 365 / (twin.logCount || 1)).toFixed(1)),
  };
}

app.listen(PORT, () => {
  console.log(`\n🌱 Carbon Twin API running on http://localhost:${PORT}`);
  console.log(`   Health: http://localhost:${PORT}/api/health\n`);
});

module.exports = app;
