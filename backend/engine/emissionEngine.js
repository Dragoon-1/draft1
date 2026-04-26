/**
 * Carbon Twin — Emission Calculation Engine
 * Modular, easily updatable emission factor system
 * Data sources: EPA GHG Hub, IPCC AR6, GHG Protocol, India MoEFCC
 */

// ── Emission Factors ──────────────────────────────────────────────────────────
// Unit: kg CO₂e per unit of activity (km, kWh, kg, item, hour, etc.)

const FACTORS = {
  transport: {
    // Road
    car_petrol:    { factor: 0.192, unit: "km",   source: "EPA 2023" },
    car_diesel:    { factor: 0.171, unit: "km",   source: "EPA 2023" },
    car_electric:  { factor: 0.053, unit: "km",   source: "IEA 2023 (India grid)" },
    car_hybrid:    { factor: 0.110, unit: "km",   source: "EPA 2023" },
    motorcycle:    { factor: 0.116, unit: "km",   source: "DEFRA 2023" },
    bus:           { factor: 0.089, unit: "km",   source: "DEFRA 2023" },
    autorickshaw:  { factor: 0.095, unit: "km",   source: "TERI India" },
    // Rail
    train:         { factor: 0.041, unit: "km",   source: "DEFRA 2023" },
    metro:         { factor: 0.031, unit: "km",   source: "GHG Protocol" },
    // Air
    flight_short:  { factor: 0.255, unit: "km",   source: "ICAO 2022" },
    flight_long:   { factor: 0.195, unit: "km",   source: "ICAO 2022" },
    // Zero emission
    bicycle:       { factor: 0.000, unit: "km",   source: "N/A" },
    walking:       { factor: 0.000, unit: "km",   source: "N/A" },
  },

  energy: {
    electricity:   { factor: 0.233, unit: "kWh",  source: "India CEA 2023" },
    natural_gas:   { factor: 2.204, unit: "m3",   source: "IPCC AR6" },
    lpg:           { factor: 1.630, unit: "litre", source: "India MoEFCC" },
    coal:          { factor: 2.420, unit: "kg",   source: "IPCC AR6" },
    diesel_gen:    { factor: 2.680, unit: "litre", source: "EPA 2023" },
    solar:         { factor: 0.041, unit: "kWh",  source: "IPCC lifecycle" },
    wind:          { factor: 0.011, unit: "kWh",  source: "IPCC lifecycle" },
    nuclear:       { factor: 0.012, unit: "kWh",  source: "IPCC lifecycle" },
  },

  food: {
    // Per kg of food
    beef:          { factor: 27.0,  unit: "kg",   source: "Poore & Nemecek 2018" },
    lamb:          { factor: 39.2,  unit: "kg",   source: "Poore & Nemecek 2018" },
    pork:          { factor: 12.1,  unit: "kg",   source: "Poore & Nemecek 2018" },
    chicken:       { factor: 6.9,   unit: "kg",   source: "Poore & Nemecek 2018" },
    fish:          { factor: 6.1,   unit: "kg",   source: "Poore & Nemecek 2018" },
    dairy:         { factor: 3.2,   unit: "kg",   source: "Poore & Nemecek 2018" },
    eggs:          { factor: 4.8,   unit: "kg",   source: "Poore & Nemecek 2018" },
    rice:          { factor: 2.7,   unit: "kg",   source: "IPCC AR6" },
    wheat:         { factor: 1.4,   unit: "kg",   source: "Poore & Nemecek 2018" },
    vegetables:    { factor: 2.0,   unit: "kg",   source: "Avg. DEFRA 2023" },
    fruits:        { factor: 1.1,   unit: "kg",   source: "Avg. DEFRA 2023" },
    legumes:       { factor: 0.9,   unit: "kg",   source: "Poore & Nemecek 2018" },
    tofu:          { factor: 3.0,   unit: "kg",   source: "Poore & Nemecek 2018" },
    // Per meal
    vegan_meal:    { factor: 1.5,   unit: "meal", source: "Oxford 2021 avg." },
    vegetarian_meal: { factor: 2.5, unit: "meal", source: "Oxford 2021 avg." },
    omnivore_meal: { factor: 5.0,   unit: "meal", source: "Oxford 2021 avg." },
    meat_heavy_meal: { factor: 7.5, unit: "meal", source: "Oxford 2021 avg." },
  },

  lifestyle: {
    clothing_new:    { factor: 8.0,   unit: "item",  source: "WRAP 2022" },
    clothing_second: { factor: 0.5,   unit: "item",  source: "WRAP 2022" },
    electronics:     { factor: 200.0, unit: "device",source: "IEA 2022" },
    smartphone:      { factor: 70.0,  unit: "device",source: "Apple/Google avg." },
    streaming:       { factor: 0.036, unit: "hour",  source: "IEA 2022" },
    online_purchase: { factor: 2.0,   unit: "order", source: "MIT 2020" },
    waste_recycled:  { factor: 0.5,   unit: "kg",   source: "WRAP 2022" },
    waste_landfill:  { factor: 2.1,   unit: "kg",   source: "EPA 2023" },
    waste_compost:   { factor: 0.1,   unit: "kg",   source: "EPA 2023" },
    hotel_night:     { factor: 28.0,  unit: "night", source: "Cornell Hotel School" },
    office_day:      { factor: 4.5,   unit: "day",  source: "Carbon Trust" },
    home_office:     { factor: 1.5,   unit: "day",  source: "Carbon Trust" },
    paper_ream:      { factor: 2.1,   unit: "ream", source: "DEFRA 2023" },
  },
};

/**
 * Calculate emission for a single activity
 * @param {string} category - transport | energy | food | lifestyle
 * @param {string} type     - specific activity type
 * @param {number} amount   - quantity of activity
 * @returns {{ emission: number, factor: number, unit: string, source: string }}
 */
function calculate(category, type, amount) {
  const catFactors = FACTORS[category];
  if (!catFactors) throw new Error(`Unknown category: ${category}`);

  const entry = catFactors[type];
  if (!entry) throw new Error(`Unknown type: ${type} in ${category}`);

  return {
    emission: parseFloat((entry.factor * amount).toFixed(4)),
    factor:   entry.factor,
    unit:     entry.unit,
    source:   entry.source,
    formula:  `${entry.factor} kg CO₂e/${entry.unit} × ${amount} ${entry.unit}`,
  };
}

/**
 * Validate that a category+type exists
 */
function isValid(category, type) {
  return !!(FACTORS[category]?.[type]);
}

/**
 * Get all types for a category with factors
 */
function getFactorsForCategory(category) {
  return FACTORS[category] || {};
}

/**
 * Calculate total emissions from an array of activity logs
 */
function calcTotal(logs) {
  return parseFloat(
    logs.reduce((sum, log) => sum + (log.emission || 0), 0).toFixed(4)
  );
}

/**
 * Group logs by category, sum emissions
 */
function groupByCategory(logs) {
  return logs.reduce((acc, log) => {
    acc[log.category] = parseFloat(((acc[log.category] || 0) + (log.emission || 0)).toFixed(4));
    return acc;
  }, {});
}

/**
 * Group logs by date, sum emissions
 */
function groupByDate(logs) {
  return logs.reduce((acc, log) => {
    const d = log.date || log.timestamp?.split("T")[0];
    acc[d] = parseFloat(((acc[d] || 0) + (log.emission || 0)).toFixed(4));
    return acc;
  }, {});
}

/**
 * Build full Carbon Twin profile from log array
 */
function buildTwin(userId, logs) {
  const total      = calcTotal(logs);
  const byCategory = groupByCategory(logs);
  const byDate     = groupByDate(logs);

  const dailyValues = Object.entries(byDate)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, value]) => ({ date, value }));

  const avgDaily = dailyValues.length
    ? dailyValues.reduce((s, d) => s + d.value, 0) / dailyValues.length
    : 0;

  const GLOBAL_AVG_DAILY = 13.15;  // kg CO₂e (~4.8t/year)
  const INDIA_AVG_DAILY  =  4.38;  // kg CO₂e (~1.6t/year)

  return {
    userId,
    totalEmissions:   parseFloat(total.toFixed(2)),
    byCategory,
    byDate,
    dailyValues,
    avgDaily:         parseFloat(avgDaily.toFixed(2)),
    projectedMonthly: parseFloat((avgDaily * 30).toFixed(2)),
    projectedYearly:  parseFloat((avgDaily * 365).toFixed(2)),
    vsGlobalAvg:      parseFloat(((avgDaily / GLOBAL_AVG_DAILY) * 100 - 100).toFixed(1)),
    vsIndiaAvg:       parseFloat(((avgDaily / INDIA_AVG_DAILY)  * 100 - 100).toFixed(1)),
    dominantCategory: Object.entries(byCategory).sort(([, a], [, b]) => b - a)[0]?.[0] || null,
    logCount:         logs.length,
    lastUpdated:      new Date().toISOString(),
  };
}

module.exports = {
  FACTORS,
  calculate,
  isValid,
  getFactorsForCategory,
  calcTotal,
  groupByCategory,
  groupByDate,
  buildTwin,
};
