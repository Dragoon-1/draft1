# 🌱 Carbon Twin — AI-Based Carbon Footprint Prediction System

> A full-stack platform that tracks, analyzes, predicts, and helps reduce individual carbon emissions using a digital twin model and machine learning.

---

## 📁 Project Structure

```
carbon-twin/
├── frontend/                   # React.js + Vite UI
│   ├── src/
│   │   ├── App.jsx             # Root component + navigation
│   │   ├── styles.css          # Global styles (dark industrial theme)
│   │   ├── pages/
│   │   │   ├── Auth.jsx        # Login / Sign-up
│   │   │   ├── Dashboard.jsx   # Carbon Twin overview + charts
│   │   │   ├── ActivityForm.jsx# Activity input module
│   │   │   ├── Predictions.jsx # ML forecasting dashboard
│   │   │   ├── Simulation.jsx  # What-If scenario engine
│   │   │   └── Recommendations.jsx  # Action plan
│   │   ├── hooks/
│   │   │   └── useLogs.js      # Activity log state + localStorage
│   │   └── utils/
│   │       ├── emissionEngine.js    # Calculation + ML logic (frontend)
│   │       └── AuthContext.jsx
│   ├── package.json
│   ├── vite.config.js
│   └── Dockerfile
│
├── backend/                    # Node.js + Express REST API
│   ├── server.js               # Main server (self-contained prototype)
│   ├── engine/
│   │   └── emissionEngine.js   # Modular emission calculation engine
│   ├── models/
│   │   └── schemas.js          # Mongoose MongoDB schemas
│   ├── routes/
│   │   ├── activities.js       # /api/activities endpoints
│   │   └── predictions.js      # /api/predict endpoints (+ ML proxy)
│   ├── package.json
│   └── Dockerfile
│
├── ml/                         # Python FastAPI ML Service
│   ├── ml_service.py           # Main ML API (Linear + ARIMA + ensemble)
│   ├── requirements.txt
│   ├── Dockerfile
│   └── data/
│       └── sample_emissions.csv  # Sample dataset (28 days)
│
├── docker-compose.yml          # Full stack orchestration
└── README.md
```

---

## 🚀 Quick Start

### Option A — Frontend Only (Instant, no backend needed)

The frontend is fully self-contained with localStorage persistence and 30 days of sample data pre-loaded.

```bash
cd frontend
npm install
npm run dev
# Open http://localhost:3000
# Sign up with any email/password
```

### Option B — Full Stack (Frontend + Backend + ML)

#### Prerequisites
- Node.js 18+
- Python 3.10+
- MongoDB (local or Atlas)

#### 1. Start the ML Service
```bash
cd ml
pip install -r requirements.txt
uvicorn ml_service:app --host 0.0.0.0 --port 8000 --reload
# Docs: http://localhost:8000/docs
```

#### 2. Start the Backend
```bash
cd backend
npm install
# Optional: set environment variables
export JWT_SECRET="your-secret-key"
export MONGO_URI="mongodb://localhost:27017/carbontwin"
export ML_SERVICE_URL="http://localhost:8000"
node server.js
# API: http://localhost:5000
```

#### 3. Start the Frontend
```bash
cd frontend
npm install
npm run dev
# UI: http://localhost:3000
```

### Option C — Docker Compose (Everything)

```bash
docker-compose up --build
# Frontend: http://localhost:3000
# Backend:  http://localhost:5000
# ML API:   http://localhost:8000
# MongoDB:  localhost:27017
```

---

## 🔌 REST API Reference

### Authentication
```
POST /api/auth/register   { name, email, password }  → { token, user }
POST /api/auth/login      { email, password }         → { token, user }
```

### Activity Tracking
```
POST /api/add-activity    { category, type, amount, note }  → { activity, twin }
GET  /api/get-emissions   ?from&to&category&limit           → { logs, twin }
```

### Predictions
```
GET  /api/predict         ?horizon=30&model=linear  → { predictions, summary, metrics }
POST /api/predict/evaluate  { daily_values }        → { linear, arima, recommended_model }
POST /api/predict/whatif    { daily_values, adjustments, horizon } → { adjusted_predictions }
```

### Recommendations & Simulation
```
GET  /api/recommend       → { recommendations }
POST /api/simulate        { adjustments: { transport: -30, energy: -50 } } → { newTotal, saving }
GET  /api/emission-factors  → all emission factors by category
```

### ML Service (Python)
```
GET  /ml/health
POST /ml/predict            { daily_values, horizon, model }
POST /ml/feature-engineer   { logs }
POST /ml/evaluate           { daily_values }
POST /ml/whatif             { daily_values, adjustments, horizon }
# Interactive docs: http://localhost:8000/docs
```

---

## 📊 Emission Factors Reference

All factors in **kg CO₂e per unit**:

| Category  | Activity         | Factor   | Unit   | Source           |
|-----------|-----------------|---------- |--------|------------------|
| Transport | Car (petrol)     | 0.192    | km     | EPA 2023         |
| Transport | Bus              | 0.089    | km     | DEFRA 2023       |
| Transport | Train            | 0.041    | km     | DEFRA 2023       |
| Transport | Electric car     | 0.053    | km     | IEA 2023         |
| Transport | Short-haul flight| 0.255   | km     | ICAO 2022        |
| Energy    | Electricity (IN) | 0.233   | kWh    | India CEA 2023   |
| Energy    | LPG              | 1.630   | litre  | India MoEFCC     |
| Energy    | Solar (lifecycle)| 0.041  | kWh    | IPCC lifecycle   |
| Food      | Beef             | 27.0    | kg     | Poore & Nemecek  |
| Food      | Vegan meal       | 1.5     | meal   | Oxford 2021      |
| Food      | Omnivore meal    | 5.0     | meal   | Oxford 2021      |
| Lifestyle | New clothing     | 8.0     | item   | WRAP 2022        |
| Lifestyle | Electronics      | 200.0   | device | IEA 2022         |

---

## 🧠 ML Module

### Models Implemented
| Model | Type | Status | Notes |
|-------|------|--------|-------|
| Linear Regression (OLS) | Baseline | ✅ Active | Fast, interpretable |
| ARIMA (simplified) | Time Series | ✅ Active | No statsmodels dep |
| Ensemble (Linear + ARIMA) | Combined | ✅ Active | Averaged predictions |
| LSTM Neural Net | Deep Learning | 🔜 Planned | Add TensorFlow |
| XGBoost | Gradient Boosting | 🔜 Planned | Add xgboost pkg |

### Evaluation Metrics
- **MAE** — Mean Absolute Error (kg CO₂e)
- **RMSE** — Root Mean Square Error (kg CO₂e)
- **MAPE** — Mean Absolute Percentage Error (%)

### Feature Engineering
- Daily emission totals per category
- Category weight percentages
- Day-of-week emission patterns
- Rolling averages (7-day, 30-day)
- Activity frequency per category

---

## 🗄️ Data Model

```
User → Activities (1:many) → CarbonTwin (1:1)
                           ↘ Snapshots (1:many)
                           ↘ Recommendations (1:many)
```

---

## 🔐 Security

- JWT authentication with 7-day expiry
- bcrypt password hashing (10 salt rounds)
- CORS restricted to frontend origins
- Input validation on all endpoints
- In production: add rate limiting, HTTPS, helmet.js

---

## 🛣️ Production Roadmap

- [ ] MongoDB Atlas integration
- [ ] Real-time updates via WebSockets
- [ ] LSTM/XGBoost model endpoints
- [ ] CSV/API data import (Fitbit, Google Maps)
- [ ] Email/push notifications for emission milestones
- [ ] Carbon offset marketplace integration
- [ ] Multi-language support
- [ ] PWA / mobile app (React Native)

---

## 📦 Tech Stack

| Layer     | Technology                     |
|-----------|-------------------------------|
| Frontend  | React 18, Vite, CSS Variables |
| Backend   | Node.js, Express 4, JWT       |
| Database  | MongoDB + Mongoose            |
| ML        | Python, FastAPI, NumPy        |
| Container | Docker, Docker Compose        |
| Auth      | JWT + bcrypt                  |

---

## 📝 License

MIT — free to use, modify, and distribute.

---

*Built with 🌱 for a more sustainable world.*
