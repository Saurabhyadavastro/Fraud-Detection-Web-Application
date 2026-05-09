export const INDIAN_CITIES = [
  "Mumbai", "Delhi", "Bengaluru", "Hyderabad", "Ahmedabad", "Chennai",
  "Kolkata", "Surat", "Pune", "Jaipur", "Lucknow", "Kanpur", "Nagpur"
];

const HIGH_RISK_COUNTRIES = ["NG", "RO", "UA", "BY", "KP", "IR", "SY", "MM"];
const ALL_COUNTRIES = ["IN", "US", "GB", "DE", "FR", "SG", ...HIGH_RISK_COUNTRIES];

const FEATURE_WEIGHTS = {
  amount_vs_avg: 12.0,
  is_foreign: 8.0,
  is_high_risk_country: 15.0,
  is_odd_hour: 7.0,
  freq_spike: 18.0,
  daily_spike: 14.0,
  high_amount: 8.0,
  very_high_amount: 14.0,
  new_account: 10.0,
  is_new_device: 6.0,
  is_vpn: 12.0,
  ip_risk: 6.0,
};

// Use true random for live continuous streaming
function random() {
  return Math.random();
}

export const genTxn = (i) => {
  // Determine if we should generate a forced "Fraud Attack" scenario (30% chance)
  const is_attack = random() > 0.7;

  // Generate random base features
  let amount = +(random() * 20000 + 100).toFixed(2);
  const avg_amount = +(random() * 5000 + 500).toFixed(2);
  
  let is_foreign = random() > 0.85;
  let is_vpn = random() > 0.85;
  let is_new_device = random() > 0.9;
  let hour_of_day = Math.floor(random() * 24);
  let transactions_last_hour = Math.floor(random() * 8);
  let transactions_last_24h = Math.floor(random() * 30);
  let account_age_days = Math.floor(random() * 365);
  let ip_risk = random();

  // If attack, mutate parameters to look highly suspicious
  if (is_attack) {
    amount = +(random() * 150000 + 60000).toFixed(2); // Massive amount
    is_foreign = true;
    is_vpn = true;
    is_new_device = true;
    transactions_last_hour = Math.floor(random() * 15) + 6; // freq spike
    transactions_last_24h = Math.floor(random() * 50) + 25; // daily spike
    ip_risk = 0.8 + (random() * 0.2); // high ip risk
  }

  // Decide location based on foreign status
  let locationCountry = "IN";
  if (is_foreign) {
    // 50% chance it's from a known high-risk country if foreign
    if (random() > 0.5) {
      locationCountry = HIGH_RISK_COUNTRIES[Math.floor(random() * HIGH_RISK_COUNTRIES.length)];
    } else {
      locationCountry = ALL_COUNTRIES[Math.floor(random() * ALL_COUNTRIES.length)];
    }
  }

  const userHomeCountry = "IN";
  const city = locationCountry === "IN" ? INDIAN_CITIES[Math.floor(random() * INDIAN_CITIES.length)] : "Foreign City";
  
  // Engineer Features
  let amount_vs_avg = amount / Math.max(avg_amount, 1.0);
  amount_vs_avg = Math.min(Math.log1p(amount_vs_avg) / Math.log1p(20), 1.0); // log scale clipping
  
  const features = {
    amount_vs_avg: amount_vs_avg,
    is_foreign: locationCountry !== userHomeCountry ? 1.0 : 0.0,
    is_high_risk_country: HIGH_RISK_COUNTRIES.includes(locationCountry) ? 1.0 : 0.0,
    is_odd_hour: (hour_of_day >= 1 && hour_of_day <= 5) ? 1.0 : 0.0,
    freq_spike: transactions_last_hour > 5 ? 1.0 : 0.0,
    daily_spike: transactions_last_24h > 20 ? 1.0 : 0.0,
    high_amount: amount > 50000 ? 1.0 : 0.0,
    very_high_amount: amount > 100000 ? 1.0 : 0.0,
    new_account: account_age_days < 7 ? 1.0 : 0.0,
    is_new_device: is_new_device ? 1.0 : 0.0,
    is_vpn: is_vpn ? 1.0 : 0.0,
    ip_risk: ip_risk,
  };

  // Predict Score
  let raw_score = 0;
  for (const [feat, weight] of Object.entries(FEATURE_WEIGHTS)) {
    raw_score += (features[feat] || 0) * weight;
  }
  
  const max_possible = Object.values(FEATURE_WEIGHTS).reduce((a, b) => a + b, 0);
  const normalised = (raw_score / max_possible) * 100;
  
  // Add noise
  const noise = (random() * 3) - 1.5;
  const fraudScore = Math.min(Math.max(normalised + noise, 0), 100).toFixed(1);
  const numericScore = parseFloat(fraudScore);

  // Determine Action
  let action = "approve";
  if (numericScore >= 80) action = "block"; // Slightly lowered threshold so Blocked is more frequent
  else if (numericScore >= 55) action = "flag";

  // Triggered Rules
  const rules = [];
  if (features.freq_spike) rules.push(`Velocity spike: ${transactions_last_hour} txns/hr`);
  if (features.is_high_risk_country) rules.push(`High-risk country: ${locationCountry}`);
  if (features.is_foreign) rules.push(`Foreign txn: ${locationCountry} ≠ ${userHomeCountry}`);
  if (features.is_odd_hour) rules.push(`Unusual hour: ${hour_of_day}:00`);
  if (features.very_high_amount) rules.push(`Very high amount: ₹${amount.toLocaleString()}`);
  else if (features.high_amount) rules.push(`High amount: ₹${amount.toLocaleString()}`);
  if (features.is_vpn) rules.push("VPN/Proxy detected");
  if (features.is_new_device) rules.push("Unrecognized device");
  if (features.new_account) rules.push(`New account (${account_age_days} days)`);
  if (features.daily_spike) rules.push(`Daily spike: ${transactions_last_24h} txns`);

  // Explicitly label attacking users
  const userName = is_attack ? `ATTACK_VECTOR_${Math.floor(random() * 999)}` : `User ${String.fromCharCode(65 + (i % 26))}${Math.floor(random() * 99)}`;

  return {
    _id: `txn_${Date.now()}_${i}`,
    transactionId: `TXN-${Math.random().toString(36).slice(2, 12).toUpperCase()}`,
    amount: amount,
    locationCountry: locationCountry,
    locationCity: city,
    action,
    fraudScore: numericScore,
    riskLevel: action === "approve" ? "low" : action === "flag" ? "medium" : "high",
    triggeredRules: rules,
    userId: { name: userName, email: is_attack ? `suspicious_${i}@proxy.net` : `user${i}@example.in` },
    createdAt: new Date(Date.now() - random() * 3600000).toISOString(),
    adminAction: action === "flag" ? "pending" : undefined,
  };
};

// Generate initial batch with guaranteed fraud
export const INITIAL_TXNS = Array.from({ length: 30 }, (_, i) => genTxn(i))
  .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

export const AREA_DATA = Array.from({ length: 24 }, (_, h) => ({
  hour: `${h.toString().padStart(2, "0")}:00`,
  approved: Math.floor(Math.random() * 120 + 10),
  flagged: Math.floor(Math.random() * 30),
  blocked: Math.floor(Math.random() * 15),
}));

export const generateBankData = (bankId) => {
  // Simple hash function to use bankId to seed randomness deterministically
  const seed = bankId.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
  
  // Custom random function seeded by bankId and iteration so it stays consistent per bank
  const seededRandom = (i) => {
    const x = Math.sin(seed + i) * 10000;
    return x - Math.floor(x);
  };

  const bankTransactions = [];
  for (let i = 0; i < 30; i++) {
    // Determine if we should generate a forced "Fraud Attack" scenario
    const is_attack = seededRandom(i) > 0.7; // 30% chance of attack

    let amount = Math.floor(seededRandom(i + 1) * 3000 + 500); // Normal amount
    let avg_amount = Math.floor(seededRandom(i + 2) * 2000 + 1000);
    let is_foreign = seededRandom(i + 3) > 0.9;
    let is_vpn = seededRandom(i + 4) > 0.8;
    let is_new_device = seededRandom(i + 5) > 0.85;
    let hour_of_day = Math.floor(seededRandom(i + 6) * 24);
    let transactions_last_hour = Math.floor(seededRandom(i + 7) * 8);
    let transactions_last_24h = Math.floor(seededRandom(i + 8) * 30);
    let account_age_days = Math.floor(seededRandom(i + 9) * 365);
    let ip_risk = seededRandom(i + 10);

    // If attack, mutate parameters to look highly suspicious
    if (is_attack) {
      amount = +(seededRandom(i + 11) * 150000 + 60000).toFixed(2); // Massive amount
      is_foreign = true;
      is_vpn = true;
      is_new_device = true;
      transactions_last_hour = Math.floor(seededRandom(i + 12) * 15) + 6; // freq spike
      transactions_last_24h = Math.floor(seededRandom(i + 13) * 50) + 25; // daily spike
      ip_risk = 0.8 + (seededRandom(i + 14) * 0.2); // high ip risk
    }

    // Decide location based on foreign status
    let locationCountry = "IN";
    if (is_foreign) {
      if (seededRandom(i + 15) > 0.5) {
        locationCountry = HIGH_RISK_COUNTRIES[Math.floor(seededRandom(i + 16) * HIGH_RISK_COUNTRIES.length)];
      } else {
        locationCountry = ALL_COUNTRIES[Math.floor(seededRandom(i + 17) * ALL_COUNTRIES.length)];
      }
    }

    const userHomeCountry = "IN";
    const city = locationCountry === "IN" ? INDIAN_CITIES[Math.floor(seededRandom(i + 18) * INDIAN_CITIES.length)] : "Foreign City";
    
    // Engineer Features
    let amount_vs_avg = amount / Math.max(avg_amount, 1.0);
    amount_vs_avg = Math.min(Math.log1p(amount_vs_avg) / Math.log1p(20), 1.0); // log scale clipping
    
    const features = {
      amount_vs_avg: amount_vs_avg,
      is_foreign: locationCountry !== userHomeCountry ? 1.0 : 0.0,
      is_high_risk_country: HIGH_RISK_COUNTRIES.includes(locationCountry) ? 1.0 : 0.0,
      is_odd_hour: (hour_of_day >= 1 && hour_of_day <= 5) ? 1.0 : 0.0,
      freq_spike: transactions_last_hour > 5 ? 1.0 : 0.0,
      daily_spike: transactions_last_24h > 20 ? 1.0 : 0.0,
      high_amount: amount > 50000 ? 1.0 : 0.0,
      very_high_amount: amount > 100000 ? 1.0 : 0.0,
      new_account: account_age_days < 7 ? 1.0 : 0.0,
      is_new_device: is_new_device ? 1.0 : 0.0,
      is_vpn: is_vpn ? 1.0 : 0.0,
      ip_risk: ip_risk,
    };

    // Predict Score
    let raw_score = 0;
    for (const [feat, weight] of Object.entries(FEATURE_WEIGHTS)) {
      raw_score += (features[feat] || 0) * weight;
    }
    
    const max_possible = Object.values(FEATURE_WEIGHTS).reduce((a, b) => a + b, 0);
    const normalised = (raw_score / max_possible) * 100;
    
    // Add noise
    const noise = (seededRandom(i + 19) * 3) - 1.5;
    const fraudScore = Math.min(Math.max(normalised + noise, 0), 100).toFixed(1);
    const numericScore = parseFloat(fraudScore);

    // Determine Action
    let action = "approve";
    if (numericScore >= 80) action = "block"; // Slightly lowered threshold so Blocked is more frequent
    else if (numericScore >= 55) action = "flag";

    // Triggered Rules
    const rules = [];
    if (features.freq_spike) rules.push(`Velocity spike: ${transactions_last_hour} txns/hr`);
    if (features.is_high_risk_country) rules.push(`High-risk country: ${locationCountry}`);
    if (features.is_foreign) rules.push(`Foreign txn: ${locationCountry}  ${userHomeCountry}`);
    if (features.is_odd_hour) rules.push(`Unusual hour: ${hour_of_day}:00`);
    if (features.very_high_amount) rules.push(`Very high amount:  ${amount.toLocaleString()}`);
    else if (features.high_amount) rules.push(`High amount:  ${amount.toLocaleString()}`);
    if (features.is_vpn) rules.push("VPN/Proxy detected");
    if (features.is_new_device) rules.push("Unrecognized device");
    if (features.new_account) rules.push(`New account (${account_age_days} days)`);
    if (features.daily_spike) rules.push(`Daily spike: ${transactions_last_24h} txns`);

    // Explicitly label attacking users
    const userName = is_attack ? `ATTACK_VECTOR_${Math.floor(seededRandom(i + 20) * 999)}` : `User ${String.fromCharCode(65 + (i % 26))}${Math.floor(seededRandom(i + 21) * 99)}`;

    bankTransactions.push({
      _id: `txn_${bankId}_${Date.now()}_${i}`,
      transactionId: `TXN-${bankId.toUpperCase()}-${Math.floor(seededRandom(i + 22) * 100000)}`,
      amount: amount,
      locationCountry: locationCountry,
      locationCity: city,
      action,
      fraudScore: numericScore,
      riskLevel: action === "approve" ? "low" : action === "flag" ? "medium" : "high",
      triggeredRules: rules,
      userId: { name: userName, email: is_attack ? `suspicious_${i}@proxy.net` : `user${i}@example.in` },
      createdAt: new Date(Date.now() - seededRandom(i + 23) * 3600000).toISOString(),
      adminAction: action === "flag" ? "pending" : undefined,
    });
  }

  bankTransactions.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  // 2. Generate Unique Chart Analytics
  const bankChartData = [];
  const baseVolume = (seed % 100) + 50;
  for (let i = 0; i < 24; i++) {
    const hour = `${i.toString().padStart(2, "0")}:00`;
    bankChartData.push({
      hour,
      approved: Math.floor(seededRandom(i) * baseVolume) + 20,
      flagged: Math.floor(seededRandom(i + 1) * (baseVolume * 0.3)),
      blocked: Math.floor(seededRandom(i + 2) * (baseVolume * 0.15)),
    });
  }

  return { transactions: bankTransactions, chartData: bankChartData };
};
