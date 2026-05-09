# FraudShield — AI-Powered Fraud Detection System

FraudShield is a sophisticated, real-time fraud detection platform that leverages machine learning to identify and prevent suspicious financial transactions. It features a high-performance backend, an intelligent ML scoring service, and a modern dashboard for real-time monitoring and manual review.

## 🌟 Key Features

- **Real-time Scoring:** Instant transaction evaluation using weighted risk rules and machine learning.
- **Modern Admin Dashboard:** Built with Next.js and Tailwind CSS for seamless transaction monitoring.
- **Automated Risk Triage:** Automatic Approval, Flagging, or Blocking based on configurable risk thresholds.
- **WebSocket Integration:** Live transaction feeds and real-time updates via Socket.IO.
- **Extensible ML Pipeline:** Modular FastAPI service designed for easy integration with advanced models (XGBoost, Random Forest).
- **Security First:** Includes JWT authentication, rate limiting, and secure headers.

## 🏗️ System Architecture

FraudShield is built as a microservices-based application:

1.  **Frontend (Next.js):** An administrative dashboard for visualizing transaction flows, reviewing flagged activities, and managing system settings.
2.  **Backend (Node.js/Express):** The central API orchestrator that handles transaction processing, data persistence (MongoDB), and real-time communication.
3.  **ML Service (FastAPI):** A dedicated Python service that evaluates transaction features and returns risk scores.

```mermaid
graph TD
    Client[POS / Client App] -->|POST /process| Backend[Node.js API]
    Backend -->|Score Request| ML[Python ML Service]
    ML -->|Fraud Score| Backend
    Backend -->|Persist| DB[(MongoDB)]
    Backend -->|Notify| Admin[Next.js Dashboard]
    Admin -->|Review| Backend
```

## 🚀 Getting Started

### Prerequisites

- Node.js (v18+)
- Python (3.9+)
- MongoDB (Local or Atlas)
- Docker (Optional, for containerized deployment)

### 1. ML Service Setup
```bash
cd ml-service
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt
uvicorn app:app --reload --port 8000
```

### 2. Backend API Setup
```bash
cd backend
npm install
# Create a .env file based on ARCHITECTURE.md
npm start
```

### 3. Frontend Dashboard Setup
```bash
cd frontend
npm install
npm run dev
```

## 🛠️ Tech Stack

- **Frontend:** Next.js 14, React, Tailwind CSS, Recharts, Lucide Icons, Framer Motion.
- **Backend:** Node.js, Express, Socket.IO, Mongoose (MongoDB).
- **ML Service:** Python, FastAPI, Scikit-learn, Pandas.
- **DevOps:** Docker, Docker Compose.

## 🔌 API Quick Reference

### Process a Transaction
`POST /api/payments/process`
```json
{
  "userId": "user_123",
  "amount": 1500.00,
  "ipAddress": "1.2.3.4",
  "deviceFingerprint": "browser_hash",
  "merchant": "Global Retail"
}
```

## 🗺️ Roadmap

- [ ] Implementation of JWT-based Authentication.
- [ ] Transition to production-grade XGBoost models.
- [ ] Advanced observability with Prometheus and Grafana.
- [ ] Mobile-native POS integration.

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.
