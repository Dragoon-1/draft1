/**
 * Carbon Twin – Emission Calculation Engine
 * Based on EPA / IPCC / GHG Protocol emission factors
 * Units: kg CO₂e per unit of activity
 */

export const EMISSION_FACTORS = {
  transport: {
    car_petrol:    0.192,   // kg CO2e per km
    car_diesel:    0.171,
    car_electric:  0.053,
    motorcycle:    0.116,
    bus:           0.089,
    train:         0.041,
    flight_short:  0.255,   // per km
    flight_long:   0.195,
    bicycle:       0.000,
    walking:       0.000,
  },
  energy: {
    electricity:   0.233,   // kg CO2e per kWh (India grid avg)
    natural_gas:   2.204,   // per m3
    lpg:           1.630,   // per litre
    coal:          2.420,   // per kg
    solar:         0.041,   // lifecycle
    wind:          0.011,
  },
  food: {
    beef:          27.0,    // kg CO2e per kg of food
    lamb:          39.2,
    pork:          12.1,
    chicken:       6.9,
    fish:          6.1,
    dairy:         3.2,
    eggs:          4.8,
    rice:          2.7,
    vegetables:    2.0,
    fruits:        1.1,
    legumes:       0.9,
    vegan_meal:    1.5,     // per meal
    vegetarian_meal: 2.5,
    omnivore_meal: 5.0,
    meat_heavy_meal: 7.5,
  },
  lifestyle: {
    clothing_new:  8.0,     // per item
    electronics:  200.0,    // per device
    streaming:    0.036,    // per hour
    online_purchase: 2.0,   // per order
    waste_recycled: 0.5,    // per kg
    waste_landfill: 2.1,    // per kg
    hotel_night:   28.0,
    office_day:    4.5,
    home_office:   1.5,
  },
};

export const CATEGORY_COLORS = {
  transport: "#2dff6e",
  energy:    "#4da6ff",
  food:      "#f5a623",
  lifestyle: "#ff6b9d",
};

export const CATEGORY_ICONS = {
  transport: "🚗",
  energy:    "⚡",
  food:      "🌱",
  lifestyle: "🛍️",
};

/**
 * Calculate emission for a single activity entry
 */
export function calcEmission(category, type, amount) {
  const factors = EMISSION_FACTORS[category];
  if (!factors || !factors[type]) return 0;
  return parseFloat((factors[type] * amount).toFixed(4));
}

/**
 * Calculate total emissions from a log array
 */
export function calcTotalEmissions(logs) {
  return logs.reduce((sum, log) => sum + (log.emission || 0), 0);
}

/**
 * Group logs by category and sum emissions
 */
export function groupByCategory(logs) {
  const grouped = {};
  logs.forEach((log) => {
    if (!grouped[log.category]) grouped[log.category] = 0;
    grouped[log.category] += log.emission || 0;
  });
  return grouped;
}

/**
 * Group logs by date
 */
export function groupByDate(logs) {
  const grouped = {};
  logs.forEach((log) => {
    const date = log.date || log.timestamp?.split("T")[0];
    if (!grouped[date]) grouped[date] = 0;
    grouped[date] += log.emission || 0;
  });
  return grouped;
}

/**
 * Simple Linear Regression prediction
 */
export function linearRegression(dataPoints) {
  const n = dataPoints.length;
  if (n < 2) return dataPoints.map((d) => ({ ...d, predicted: d.value }));

  let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0;
  dataPoints.forEach((d, i) => {
    sumX += i; sumY += d.value;
    sumXY += i * d.value; sumX2 += i * i;
  });

  const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
  const intercept = (sumY - slope * sumX) / n;

  return dataPoints.map((d, i) => ({
    ...d,
    predicted: parseFloat((slope * i + intercept).toFixed(3)),
  }));
}

/**
 * Predict future N values using linear regression
 */
export function predictFuture(dataPoints, futurePeriods = 4) {
  const n = dataPoints.length;
  if (n < 2) return [];

  let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0;
  dataPoints.forEach((d, i) => {
    sumX += i; sumY += d.value;
    sumXY += i * d.value; sumX2 += i * i;
  });

  const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
  const intercept = (sumY - slope * sumX) / n;

  const predictions = [];
  for (let i = 0; i < futurePeriods; i++) {
    const idx = n + i;
    predictions.push({
      value: Math.max(0, parseFloat((slope * idx + intercept).toFixed(3))),
      predicted: true,
    });
  }
  return predictions;
}

/**
 * Build the Carbon Twin profile from logs
 */
export function buildCarbonTwin(logs) {
  const total = calcTotalEmissions(logs);
  const byCategory = groupByCategory(logs);
  const byDate = groupByDate(logs);

  const dailyValues = Object.entries(byDate)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, value]) => ({ date, value }));

  const avgDaily = dailyValues.length
    ? dailyValues.reduce((s, d) => s + d.value, 0) / dailyValues.length
    : 0;

  const global_avg_daily = 13.15; // kg CO2e (global average ~4.8t/year)
  const india_avg_daily  = 4.38;  // India average

  return {
    totalEmissions:   parseFloat(total.toFixed(2)),
    byCategory,
    byDate,
    dailyValues,
    avgDaily:         parseFloat(avgDaily.toFixed(2)),
    projectedMonthly: parseFloat((avgDaily * 30).toFixed(2)),
    projectedYearly:  parseFloat((avgDaily * 365).toFixed(2)),
    vsGlobalAvg:      parseFloat(((avgDaily / global_avg_daily) * 100 - 100).toFixed(1)),
    vsIndiaAvg:       parseFloat(((avgDaily / india_avg_daily) * 100 - 100).toFixed(1)),
    dominantCategory: Object.entries(byCategory).sort(([, a], [, b]) => b - a)[0]?.[0],
    logCount:         logs.length,
  };
}

/**
 * Generate rule-based recommendations
 */
export function generateRecommendations(twin, logs) {
  const recs = [];
  const { byCategory, avgDaily } = twin;

  const transport = byCategory.transport || 0;
  const energy    = byCategory.energy    || 0;
  const food      = byCategory.food      || 0;
  const lifestyle = byCategory.lifestyle || 0;
  const total = transport + energy + food + lifestyle || 1;

  if (transport / total > 0.35) {
    recs.push({
      category: "transport",
      icon: "🚌",
      priority: "high",
      title: "Switch to Public Transport",
      desc: "Your transport emissions are above 35% of total. Taking the bus 3x/week can save significant CO₂.",
      impact: `Est. savings: ${(transport * 0.3).toFixed(1)} kg CO₂/day`,
      saving_pct: 30,
    });
    recs.push({
      category: "transport",
      icon: "🚴",
      priority: "medium",
      title: "Cycle for Short Trips",
      desc: "Replacing car trips under 5km with cycling eliminates emissions entirely for those journeys.",
      impact: `Est. savings: ${(transport * 0.15).toFixed(1)} kg CO₂/day`,
      saving_pct: 15,
    });
  }

  if (energy / total > 0.25) {
    recs.push({
      category: "energy",
      icon: "☀️",
      priority: "high",
      title: "Consider Solar Energy",
      desc: "Switching to solar panels can reduce home electricity emissions by up to 80%.",
      impact: `Est. savings: ${(energy * 0.8).toFixed(1)} kg CO₂/day`,
      saving_pct: 80,
    });
    recs.push({
      category: "energy",
      icon: "💡",
      priority: "medium",
      title: "LED Lighting & Smart Thermostat",
      desc: "LED bulbs use 75% less energy. A smart thermostat saves 10-15% on heating/cooling.",
      impact: `Est. savings: ${(energy * 0.12).toFixed(1)} kg CO₂/day`,
      saving_pct: 12,
    });
  }

  if (food / total > 0.25) {
    recs.push({
      category: "food",
      icon: "🥗",
      priority: "high",
      title: "Reduce Beef Consumption",
      desc: "Beef has 27x more emissions than plant proteins. Swapping 2 beef meals/week makes a huge difference.",
      impact: `Est. savings: ${(food * 0.35).toFixed(1)} kg CO₂/day`,
      saving_pct: 35,
    });
    recs.push({
      category: "food",
      icon: "🌿",
      priority: "medium",
      title: "Plant-Based Days",
      desc: "2 fully plant-based days per week reduces diet emissions by ~28%.",
      impact: `Est. savings: ${(food * 0.28).toFixed(1)} kg CO₂/day`,
      saving_pct: 28,
    });
  }

  if (lifestyle / total > 0.15) {
    recs.push({
      category: "lifestyle",
      icon: "♻️",
      priority: "medium",
      title: "Improve Waste Recycling",
      desc: "Recycling reduces landfill methane. Composting organic waste also cuts emissions.",
      impact: `Est. savings: ${(lifestyle * 0.2).toFixed(1)} kg CO₂/day`,
      saving_pct: 20,
    });
  }

  // Universal recs
  recs.push({
    category: "transport",
    icon: "🏠",
    priority: "low",
    title: "Work From Home Days",
    desc: "Each WFH day saves commute emissions. If possible, negotiate 2 days/week remote.",
    impact: "Est. savings: 1.5–3.0 kg CO₂/day worked",
    saving_pct: 10,
  });

  return recs.sort((a, b) =>
    ["high", "medium", "low"].indexOf(a.priority) - ["high", "medium", "low"].indexOf(b.priority)
  );
}

/**
 * What-if simulation: adjust category emissions by percentages
 */
export function simulateWhatIf(twin, adjustments) {
  const { byCategory } = twin;
  let newTotal = 0;
  const newByCategory = {};

  Object.entries(byCategory).forEach(([cat, val]) => {
    const adj = adjustments[cat] || 0; // -100 to +100
    const newVal = Math.max(0, val * (1 + adj / 100));
    newByCategory[cat] = parseFloat(newVal.toFixed(3));
    newTotal += newVal;
  });

  const oldTotal = twin.totalEmissions;
  const saving = parseFloat((oldTotal - newTotal).toFixed(3));
  const savingPct = oldTotal > 0 ? ((saving / oldTotal) * 100).toFixed(1) : 0;

  return {
    newTotal: parseFloat(newTotal.toFixed(3)),
    newByCategory,
    saving,
    savingPct,
    newProjectedYearly: parseFloat(((newTotal / (twin.logCount || 1)) * 365).toFixed(1)),
  };
}
