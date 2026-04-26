/**
 * Carbon Twin — Activity Routes (modular version)
 * Mount at /api/activities in a production Express app
 */

const express = require("express");
const router  = express.Router();
const engine  = require("../engine/emissionEngine");

// POST /api/activities — log a new activity
router.post("/", (req, res) => {
  const { category, type, amount, note, date } = req.body;

  // Validation
  if (!category || !type || amount == null)
    return res.status(400).json({ error: "category, type, and amount are required" });
  if (!engine.isValid(category, type))
    return res.status(400).json({ error: `Invalid type '${type}' for category '${category}'` });
  if (isNaN(parseFloat(amount)) || parseFloat(amount) < 0)
    return res.status(400).json({ error: "amount must be a non-negative number" });

  const result = engine.calculate(category, type, parseFloat(amount));

  const activity = {
    id:        `act_${Date.now()}`,
    userId:    req.user.id,
    category,
    type,
    amount:    parseFloat(amount),
    emission:  result.emission,
    label:     type.replace(/_/g, " "),
    note:      note || "",
    date:      date || new Date().toISOString().split("T")[0],
    timestamp: new Date().toISOString(),
    metadata: {
      factor:  result.factor,
      unit:    result.unit,
      source:  result.source,
      formula: result.formula,
    },
  };

  res.status(201).json({ success: true, activity });
});

// GET /api/activities — fetch logs with filters
router.get("/", (req, res) => {
  const { from, to, category, limit = "100", page = "1" } = req.query;
  // In production: query MongoDB with userId + filters
  res.json({
    message: "Connect to MongoDB for persistent storage",
    filters: { from, to, category },
    pagination: { limit: parseInt(limit), page: parseInt(page) },
  });
});

// GET /api/activities/summary — aggregated stats
router.get("/summary", (req, res) => {
  res.json({
    message: "Returns daily/weekly/monthly aggregated emission totals per category",
    shape: {
      daily:   [{ date: "YYYY-MM-DD", transport: 0, energy: 0, food: 0, lifestyle: 0, total: 0 }],
      weekly:  [{ week: "2024-W01", total: 0 }],
      monthly: [{ month: "2024-01", total: 0 }],
    },
  });
});

// DELETE /api/activities/:id — remove a log entry
router.delete("/:id", (req, res) => {
  res.json({ success: true, deleted: req.params.id });
});

module.exports = router;
