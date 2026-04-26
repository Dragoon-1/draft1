/**
 * Carbon Twin — Prediction Routes
 * Calls the Python ML microservice for advanced models
 */

const express = require("express");
const router  = express.Router();

const ML_URL = process.env.ML_SERVICE_URL || "http://localhost:8000";

async function fetchML(path, body) {
  const res = await fetch(`${ML_URL}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`ML service error: ${res.status}`);
  return res.json();
}

// GET /api/predict?horizon=30&model=linear
router.get("/", async (req, res) => {
  const { horizon = 30, model = "linear" } = req.query;
  const twin = req.twin; // attached by middleware

  if (!twin || twin.dailyValues.length < 2) {
    return res.json({
      predictions: [],
      message: "Need at least 2 days of data",
    });
  }

  try {
    // Try ML service first, fall back to built-in
    const result = await fetchML("/ml/predict", {
      daily_values: twin.dailyValues,
      horizon: parseInt(horizon),
      model,
    });
    res.json(result);
  } catch (err) {
    // Built-in fallback: simple linear regression
    const preds = builtinLinear(twin.dailyValues, parseInt(horizon));
    res.json({ predictions: preds, model: "linear-fallback", mlServiceError: err.message });
  }
});

// POST /api/predict/evaluate
router.post("/evaluate", async (req, res) => {
  const { daily_values } = req.body;
  if (!daily_values || daily_values.length < 10)
    return res.status(400).json({ error: "Need at least 10 data points" });

  try {
    const result = await fetchML("/ml/evaluate", { daily_values, horizon: 14 });
    res.json(result);
  } catch (err) {
    res.status(503).json({ error: "ML service unavailable", detail: err.message });
  }
});

// POST /api/predict/whatif
router.post("/whatif", async (req, res) => {
  const { daily_values, adjustments, horizon = 30 } = req.body;

  try {
    const result = await fetchML("/ml/whatif", { daily_values, adjustments, horizon });
    res.json(result);
  } catch (err) {
    res.status(503).json({ error: "ML service unavailable", detail: err.message });
  }
});

// ── Built-in linear regression fallback ──────────────────────────────────────
function builtinLinear(dailyValues, horizon) {
  const n = dailyValues.length;
  let sx = 0, sy = 0, sxy = 0, sx2 = 0;
  dailyValues.forEach(({ value }, i) => {
    sx += i; sy += value; sxy += i * value; sx2 += i * i;
  });
  const denom = n * sx2 - sx * sx;
  const slope = denom ? (n * sxy - sx * sy) / denom : 0;
  const intercept = (sy - slope * sx) / n;

  return Array.from({ length: horizon }, (_, i) => ({
    day: i + 1,
    value: Math.max(0, parseFloat((slope * (n + i) + intercept).toFixed(3))),
    predicted: true,
  }));
}

module.exports = router;
