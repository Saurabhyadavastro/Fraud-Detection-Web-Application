"""
AI Fraud Detection - Python FastAPI ML Microservice
====================================================
Serves a trained (simulated) fraud detection model via REST API.
Accepts transaction features and returns a risk score (0-100).
"""

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import Optional
import numpy as np
import uvicorn
import logging
from datetime import datetime
import hashlib

# ── Logging ────────────────────────────────────────────────────────────────
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
logger = logging.getLogger(__name__)

# ── App Init ───────────────────────────────────────────────────────────────
app = FastAPI(
    title="FraudShield ML Microservice",
    description="Real-time fraud probability scoring engine",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Request / Response Schemas ─────────────────────────────────────────────
class TransactionFeatures(BaseModel):
    transaction_id: str
    user_id: str
    amount: float = Field(..., gt=0, description="Transaction amount in USD")
    location_country: str = Field(..., description="ISO 3166-1 alpha-2 country code")
    user_home_country: str = Field(..., description="User's registered country")
    ip_address: str
    device_fingerprint: str
    hour_of_day: int = Field(..., ge=0, le=23)
    day_of_week: int = Field(..., ge=0, le=6)      # 0=Monday
    transactions_last_hour: int = Field(default=0)
    transactions_last_24h: int = Field(default=0)
    account_age_days: int = Field(default=30)
    avg_transaction_amount: float = Field(default=100.0)
    is_new_device: bool = Field(default=False)
    is_vpn_detected: bool = Field(default=False)

class FraudScoreResponse(BaseModel):
    transaction_id: str
    fraud_score: float             # 0–100
    risk_level: str                # "low" | "medium" | "high"
    action: str                    # "approve" | "flag" | "block"
    confidence: float              # model confidence 0–1
    triggered_rules: list[str]
    scored_at: str

# ── Feature Engineering ────────────────────────────────────────────────────
HIGH_RISK_COUNTRIES = {"NG", "RO", "UA", "BY", "KP", "IR", "SY", "MM"}
ODD_HOURS = set(range(1, 6))  # 1 AM – 5 AM

def engineer_features(t: TransactionFeatures) -> dict:
    """Convert raw transaction data into ML-ready numeric features."""
    amount_vs_avg = t.amount / max(t.avg_transaction_amount, 1.0)
    is_foreign = t.location_country != t.user_home_country
    is_high_risk_country = t.location_country in HIGH_RISK_COUNTRIES
    is_odd_hour = t.hour_of_day in ODD_HOURS
    freq_spike = t.transactions_last_hour > 5
    daily_spike = t.transactions_last_24h > 20
    high_amount = t.amount > 5000
    very_high_amount = t.amount > 10000
    new_account = t.account_age_days < 7
    
    # IP risk: simple deterministic hash-based mock
    ip_hash = int(hashlib.md5(t.ip_address.encode()).hexdigest(), 16) % 100
    ip_risk = ip_hash / 100.0

    return {
        "amount_vs_avg": amount_vs_avg,
        "is_foreign": float(is_foreign),
        "is_high_risk_country": float(is_high_risk_country),
        "is_odd_hour": float(is_odd_hour),
        "freq_spike": float(freq_spike),
        "daily_spike": float(daily_spike),
        "high_amount": float(high_amount),
        "very_high_amount": float(very_high_amount),
        "new_account": float(new_account),
        "is_new_device": float(t.is_new_device),
        "is_vpn": float(t.is_vpn_detected),
        "ip_risk": ip_risk,
    }

# ── Mock ML Model ──────────────────────────────────────────────────────────
# In production, replace with: model = joblib.load("fraud_model.pkl")
# This simulates a trained XGBoost / sklearn model's decision logic.

FEATURE_WEIGHTS = {
    "amount_vs_avg":       12.0,
    "is_foreign":           8.0,
    "is_high_risk_country": 15.0,
    "is_odd_hour":          7.0,
    "freq_spike":           18.0,
    "daily_spike":          14.0,
    "high_amount":          8.0,
    "very_high_amount":     14.0,
    "new_account":          10.0,
    "is_new_device":        6.0,
    "is_vpn":               12.0,
    "ip_risk":              6.0,
}

def predict_fraud_score(features: dict) -> tuple[float, float]:
    """
    Simulate ML model prediction.
    Returns (fraud_score: 0–100, confidence: 0–1).
    """
    raw_score = 0.0
    for feat, weight in FEATURE_WEIGHTS.items():
        val = features.get(feat, 0.0)
        # Clip amount_vs_avg contribution (log scale)
        if feat == "amount_vs_avg":
            val = min(np.log1p(val) / np.log1p(20), 1.0)
        raw_score += val * weight

    # Normalise to 0–100 with sigmoid smoothing
    max_possible = sum(FEATURE_WEIGHTS.values())
    normalised = (raw_score / max_possible) * 100

    # Add small gaussian noise to simulate model stochasticity
    noise = np.random.normal(0, 1.5)
    score = float(np.clip(normalised + noise, 0, 100))

    # Confidence: higher when score is clearly high or low
    confidence = 1.0 - abs(score - 50) / 50 * 0.3
    confidence = float(np.clip(confidence + np.random.normal(0, 0.02), 0.5, 0.99))

    return round(score, 2), round(confidence, 3)

def get_triggered_rules(features: dict, t: TransactionFeatures) -> list[str]:
    """Return human-readable rules that contributed to the score."""
    rules = []
    if features["freq_spike"]:
        rules.append(f"Velocity spike: {t.transactions_last_hour} txns in last hour")
    if features["is_high_risk_country"]:
        rules.append(f"High-risk originating country: {t.location_country}")
    if features["is_foreign"]:
        rules.append(f"Foreign transaction: {t.location_country} ≠ home {t.user_home_country}")
    if features["is_odd_hour"]:
        rules.append(f"Unusual hour: {t.hour_of_day:02d}:00 UTC")
    if features["very_high_amount"]:
        rules.append(f"Very high amount: ${t.amount:,.2f}")
    elif features["high_amount"]:
        rules.append(f"High amount: ${t.amount:,.2f}")
    if features["is_vpn"]:
        rules.append("VPN / proxy detected")
    if features["is_new_device"]:
        rules.append("Unrecognised device fingerprint")
    if features["new_account"]:
        rules.append(f"New account: {t.account_age_days} days old")
    if features["daily_spike"]:
        rules.append(f"Daily spike: {t.transactions_last_24h} txns today")
    return rules

# ── Routes ─────────────────────────────────────────────────────────────────
@app.get("/")
async def root():
    return {
        "message": "FraudShield ML Microservice is operational",
        "endpoints": {
            "health": "/health",
            "score": "/score (POST)",
            "batch_score": "/batch-score (POST)"
        }
    }


@app.get("/health")
async def health_check():
    return {"status": "operational", "service": "FraudShield ML", "version": "1.0.0"}


@app.post("/score", response_model=FraudScoreResponse)
async def score_transaction(transaction: TransactionFeatures):
    """
    Primary scoring endpoint.
    Accepts transaction features, returns fraud probability score.
    """
    logger.info(f"Scoring transaction {transaction.transaction_id} | amount=${transaction.amount}")

    try:
        features = engineer_features(transaction)
        score, confidence = predict_fraud_score(features)
        triggered = get_triggered_rules(features, transaction)

        # Action thresholds
        if score < 60:
            risk_level, action = "low", "approve"
        elif score <= 85:
            risk_level, action = "medium", "flag"
        else:
            risk_level, action = "high", "block"

        response = FraudScoreResponse(
            transaction_id=transaction.transaction_id,
            fraud_score=score,
            risk_level=risk_level,
            action=action,
            confidence=confidence,
            triggered_rules=triggered,
            scored_at=datetime.utcnow().isoformat() + "Z",
        )
        logger.info(f"→ Score: {score:.1f} | Action: {action.upper()}")
        return response

    except Exception as e:
        logger.error(f"Scoring error for {transaction.transaction_id}: {e}")
        raise HTTPException(status_code=500, detail=f"Model scoring failed: {str(e)}")


@app.post("/batch-score")
async def batch_score(transactions: list[TransactionFeatures]):
    """Score multiple transactions in one call (for replay/backfill use)."""
    if len(transactions) > 100:
        raise HTTPException(status_code=400, detail="Batch limit is 100 transactions")
    results = []
    for t in transactions:
        features = engineer_features(t)
        score, confidence = predict_fraud_score(features)
        triggered = get_triggered_rules(features, t)
        action = "approve" if score < 60 else ("flag" if score <= 85 else "block")
        results.append({"transaction_id": t.transaction_id, "fraud_score": score, "action": action})
    return {"results": results, "count": len(results)}


# ── Entry Point ────────────────────────────────────────────────────────────
if __name__ == "__main__":
    uvicorn.run("app:app", host="0.0.0.0", port=8000, reload=True)
