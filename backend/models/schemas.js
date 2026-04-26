/**
 * Carbon Twin — MongoDB Mongoose Models
 * Drop-in replacement for in-memory store in server.js
 * Usage: const { User, Activity, CarbonTwin } = require('./models/schemas');
 */

const mongoose = require("mongoose");

// ── User ──────────────────────────────────────────────────────────────────────
const UserSchema = new mongoose.Schema(
  {
    name:         { type: String, required: true, trim: true },
    email:        { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    preferences: {
      units:       { type: String, enum: ["metric", "imperial"], default: "metric" },
      timezone:    { type: String, default: "UTC" },
      dietType:    { type: String, enum: ["vegan", "vegetarian", "omnivore", "flexitarian"], default: "omnivore" },
      transport:   { type: String, default: "car_petrol" },
    },
  },
  { timestamps: true }
);

// ── Activity Log ──────────────────────────────────────────────────────────────
const ActivitySchema = new mongoose.Schema(
  {
    userId:   { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    category: { type: String, enum: ["transport", "energy", "food", "lifestyle"], required: true },
    type:     { type: String, required: true },
    amount:   { type: Number, required: true, min: 0 },
    emission: { type: Number, required: true, min: 0 },  // kg CO2e
    label:    { type: String },
    note:     { type: String, maxlength: 500 },
    date:     { type: String, required: true },           // YYYY-MM-DD
    metadata: {
      emissionFactor: Number,
      unit: String,
      source: { type: String, default: "manual" },       // manual | import | api
    },
  },
  { timestamps: true }
);

ActivitySchema.index({ userId: 1, date: -1 });
ActivitySchema.index({ userId: 1, category: 1 });

// ── Carbon Twin (live profile) ────────────────────────────────────────────────
const CarbonTwinSchema = new mongoose.Schema(
  {
    userId:   { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    totalEmissions: { type: Number, default: 0 },        // kg CO2e total logged
    byCategory: {
      transport: { type: Number, default: 0 },
      energy:    { type: Number, default: 0 },
      food:      { type: Number, default: 0 },
      lifestyle: { type: Number, default: 0 },
    },
    dailySummaries: [
      {
        date:  String,
        total: Number,
        transport: Number,
        energy:    Number,
        food:      Number,
        lifestyle: Number,
      },
    ],
    stats: {
      avgDaily:          { type: Number, default: 0 },
      projectedMonthly:  { type: Number, default: 0 },
      projectedYearly:   { type: Number, default: 0 },
      vsGlobalAvg:       { type: Number, default: 0 },   // % above/below global avg
      vsIndiaAvg:        { type: Number, default: 0 },
      dominantCategory:  { type: String },
      logCount:          { type: Number, default: 0 },
      streakDays:        { type: Number, default: 0 },   // consecutive logging days
    },
    predictions: {
      model:          { type: String, default: "linear" },
      weeklyForecast: Number,
      monthlyForecast: Number,
      yearlyForecast:  Number,
      lastComputed:    Date,
    },
    badges: [
      {
        id:        String,
        name:      String,
        icon:      String,
        earnedAt:  Date,
      },
    ],
    lastUpdated: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

// ── Emission Snapshot (historical record) ─────────────────────────────────────
const SnapshotSchema = new mongoose.Schema({
  userId:    { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  date:      { type: String, required: true },  // YYYY-MM-DD
  emissions: {
    total:     Number,
    transport: Number,
    energy:    Number,
    food:      Number,
    lifestyle: Number,
  },
  context: {
    notes: String,
    tags:  [String],
  },
}, { timestamps: true });

SnapshotSchema.index({ userId: 1, date: 1 }, { unique: true });

// ── Recommendation Log ────────────────────────────────────────────────────────
const RecommendationSchema = new mongoose.Schema({
  userId:   { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  title:    String,
  category: String,
  priority: { type: String, enum: ["high", "medium", "low"] },
  status:   { type: String, enum: ["pending", "done", "dismissed"], default: "pending" },
  impact: {
    estimatedSavingKg:  Number,
    estimatedSavingPct: Number,
  },
  shownAt:    { type: Date, default: Date.now },
  resolvedAt: Date,
});

module.exports = {
  User:           mongoose.model("User", UserSchema),
  Activity:       mongoose.model("Activity", ActivitySchema),
  CarbonTwin:     mongoose.model("CarbonTwin", CarbonTwinSchema),
  Snapshot:       mongoose.model("Snapshot", SnapshotSchema),
  Recommendation: mongoose.model("Recommendation", RecommendationSchema),
};
