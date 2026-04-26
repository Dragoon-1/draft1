import { useState, useCallback } from "react";

const KEY_PREFIX = "ct_logs_";

export function useLogs(userId) {
  const storageKey = KEY_PREFIX + userId;

  const [logs, setLogs] = useState(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      return saved ? JSON.parse(saved) : getSampleData();
    } catch {
      return getSampleData();
    }
  });

  const addLog = useCallback((entry) => {
    const newLog = {
      ...entry,
      id: Date.now().toString(),
      timestamp: new Date().toISOString(),
      date: new Date().toISOString().split("T")[0],
    };
    setLogs((prev) => {
      const updated = [newLog, ...prev];
      localStorage.setItem(storageKey, JSON.stringify(updated));
      return updated;
    });
    return newLog;
  }, [storageKey]);

  const clearLogs = useCallback(() => {
    localStorage.removeItem(storageKey);
    setLogs([]);
  }, [storageKey]);

  return { logs, addLog, clearLogs };
}

/** Generates 30 days of sample data so the app looks populated on first load */
function getSampleData() {
  const logs = [];
  const now = new Date();

  const activities = [
    { category: "transport", type: "car_petrol",    amount: 25,   emission: 4.8  },
    { category: "transport", type: "bus",            amount: 15,   emission: 1.34 },
    { category: "energy",    type: "electricity",    amount: 12,   emission: 2.80 },
    { category: "food",      type: "omnivore_meal",  amount: 3,    emission: 15.0 },
    { category: "food",      type: "vegetarian_meal",amount: 1,    emission: 2.5  },
    { category: "lifestyle", type: "waste_landfill", amount: 0.8,  emission: 1.68 },
    { category: "transport", type: "train",          amount: 40,   emission: 1.64 },
    { category: "energy",    type: "lpg",            amount: 2,    emission: 3.26 },
    { category: "food",      type: "beef",           amount: 0.3,  emission: 8.1  },
    { category: "food",      type: "vegetables",     amount: 1,    emission: 2.0  },
    { category: "lifestyle", type: "clothing_new",   amount: 1,    emission: 8.0  },
    { category: "transport", type: "car_electric",   amount: 30,   emission: 1.59 },
  ];

  for (let d = 29; d >= 0; d--) {
    const date = new Date(now);
    date.setDate(date.getDate() - d);
    const dateStr = date.toISOString().split("T")[0];

    // 2-4 activities per day
    const count = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < count; i++) {
      const act = activities[Math.floor(Math.random() * activities.length)];
      const variance = 0.7 + Math.random() * 0.6;
      logs.push({
        ...act,
        amount: parseFloat((act.amount * variance).toFixed(2)),
        emission: parseFloat((act.emission * variance).toFixed(3)),
        id: `sample_${d}_${i}`,
        timestamp: date.toISOString(),
        date: dateStr,
        label: act.type.replace(/_/g, " "),
      });
    }
  }
  return logs;
}
