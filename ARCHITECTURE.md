# FraudShield — AI Fraud Detection System
## System Architecture & Setup Guide

---

## 📐 Data Flow Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                         CLIENT / POS SYSTEM                         │
│            POST /api/payments/process  { userId, amount, ... }      │
└─────────────────────────────┬───────────────────────────────────────┘
                              │ HTTPS
                              ▼
┌─────────────────────────────────────────────────────────────────────┐
│               NODE.JS / EXPRESS API  (port 4000)                    │
│  1. Validate & enrich request (GeoIP, device check)                 │
│  2. Query MongoDB for velocity metrics (txns last 1h / 24h)         │
│  3. Build ML feature payload                                        │
│  4. ──────────► POST /score  ──────────► PYTHON FastAPI             │
│  5. ◄────────── { fraudScore, action, rules } ◄──────────           │
│  6. Persist Transaction document to MongoDB                         │
│  7. Broadcast new_transaction event via Socket.IO                   │
│  8. Return { action, fraudScore, message } to client                │
└─────────────────────────────┬───────────────────────────────────────┘
                              │ MongoDB Change Stream
                              ▼
┌─────────────────────────────────────────────────────────────────────┐
│           REACT ADMIN DASHBOARD  (Next.js, port 3000)               │
│  • Socket.IO listener → real-time transaction feed                  │
│  • REST polling → stats cards, chart data                           │
│  • Manual review UI for flagged transactions                        │
└─────────────────────────────────────────────────────────────────────┘
```

## 🧠 ML Scoring Logic

```
Transaction Features ──► Feature Engineering ──► Weighted Scoring
                                                       │
                                              ┌────────┴────────┐
                                          Score < 60        Score 60–85      Score > 85
                                              │                  │                │
                                           APPROVE             FLAG            BLOCK
                                         (Green)            (Yellow)          (Red)
```

### Feature Weights (Mock Model)

| Feature                    | Weight |
|---------------------------|--------|
| Velocity spike (1h)       | 18     |
| High-risk country         | 15     |
| Daily spike (24h)         | 14     |
| Very high amount (>$10k)  | 14     |
| Foreign transaction       | 8      |
| High amount (>$5k)        | 8      |
| New account (<7 days)     | 10     |
| VPN detected              | 12     |
| Odd hour (1–5 AM)         | 7      |
| New device fingerprint    | 6      |
| IP risk score             | 6      |
| Amount vs average ratio   | 12     |

In production, replace with a trained XGBoost model loaded via `joblib.load()`.

---

## 📁 Project Structure

```
fraud-detection/
├── ml-service/
│   ├── app.py                 # FastAPI ML microservice
│   └── requirements.txt
│
├── backend/
│   ├── models/
│   │   ├── Transaction.js     # MongoDB transaction schema
│   │   └── User.js            # MongoDB user schema
│   ├── controllers/
│   │   └── paymentController.js  # Core fraud detection logic
│   ├── routes/
│   │   └── payments.js
│   ├── server.js              # Express + Socket.IO entry point
│   ├── package.json
│   └── .env
│
└── frontend/
    ├── components/
    │   └── FraudDashboard.jsx # Main admin dashboard
    ├── pages/
    │   └── index.js           # Next.js entry
    └── package.json
```

---

## 🚀 Setup & Running

### 1. Python ML Service

```bash
cd ml-service
pip install -r requirements.txt
uvicorn app:app --host 0.0.0.0 --port 8000 --reload
# → http://localhost:8000/docs  (Swagger UI)
```

### 2. Node.js Backend

Create `backend/.env`:
```
MONGO_URI=mongodb://localhost:27017/fraudshield
ML_SERVICE_URL=http://localhost:8000
ML_TIMEOUT_MS=5000
FRONTEND_URL=http://localhost:3000
PORT=4000
```

```bash
cd backend
npm install
npm run dev
# → http://localhost:4000
```

### 3. React Frontend

```bash
cd frontend
npm install
npm run dev
# → http://localhost:3000
```

---

## 🔌 API Reference

### Process Payment
```http
POST /api/payments/process
Content-Type: application/json

{
  "userId": "64abc123...",
  "amount": 1500.00,
  "ipAddress": "192.168.1.100",
  "deviceFingerprint": "fp_abc123xyz",
  "currency": "USD",
  "merchant": "Amazon"
}
```

Response (Approved):
```json
{
  "success": true,
  "transactionId": "TXN-A1B2C3D4E5F6G7H8",
  "action": "approve",
  "fraudScore": 23.4,
  "riskLevel": "low",
  "message": "Transaction approved.",
  "processingMs": 142
}
```

Response (Blocked):
```json
{
  "success": false,
  "action": "block",
  "fraudScore": 91.2,
  "triggeredRules": ["Velocity spike: 8 txns in last hour", "VPN / proxy detected"]
}
```

### Get Dashboard Stats
```http
GET /api/payments/stats
```

### Get Transactions (Paginated)
```http
GET /api/payments/transactions?action=flag&adminAction=pending&page=1&limit=20
```

### Review Flagged Transaction
```http
PATCH /api/payments/:id/review
Content-Type: application/json

{
  "adminAction": "approved",
  "adminNotes": "Verified with customer via phone."
}
```

---

## 🔮 Phase 3 & 4 Outline

### Phase 3 — Authentication & Security
- JWT auth middleware with refresh tokens
- Role-based access (user/admin/superadmin)
- bcrypt password hashing (already in User model)
- Helmet.js security headers (already configured)
- Input sanitisation with `express-validator`

### Phase 4 — Production ML Model
- Train on real dataset (e.g. Kaggle IEEE-CIS Fraud Detection)
- XGBoost with SMOTE for class imbalance
- `joblib.dump(model, "fraud_model.pkl")` + load in FastAPI
- Model versioning with MLflow
- A/B testing framework for model comparison
- Scheduled retraining pipeline (Celery + Redis)

### Phase 5 — Infrastructure
- Docker Compose for all three services
- Redis for session cache + rate limit storage
- Nginx reverse proxy
- GitHub Actions CI/CD pipeline
- Prometheus + Grafana observability stack
