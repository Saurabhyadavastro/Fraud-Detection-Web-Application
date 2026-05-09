import { useState, useEffect, useRef, useMemo } from "react";
import dynamic from "next/dynamic";
import { motion, AnimatePresence } from "framer-motion";
import { Shield, Activity, Users, Globe, Lock, AlertTriangle, CheckCircle, Database, Building2, X } from "lucide-react";
import Cookies from "js-cookie";
import { useRouter } from "next/router";
import { BANKS } from "../lib/banks";
import { INITIAL_TXNS, genTxn, AREA_DATA as STATIC_AREA_DATA, generateBankData } from "../lib/mockData";
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip, ResponsiveContainer, Cell,
} from "recharts";

// Mock Audit Log
const AUDIT_LOGS = [
  { id: 1, time: "10:42 AM", user: "SYS_ADMIN_01", action: "System Login", status: "success" },
  { id: 2, time: "10:35 AM", user: "HDFC_API_KEY", action: "Bulk Rule Update", status: "success" },
  { id: 3, time: "10:12 AM", user: "AXIS_USER_99", action: "Failed Login Attempt", status: "failed" },
  { id: 4, time: "09:55 AM", user: "SYS_ADMIN_01", action: "Force Block TXN-99X", status: "success" },
  { id: 5, time: "09:10 AM", user: "UNKNOWN_IP", action: "Port Scan Detected", status: "failed" },
];

export default function AdminDashboard() {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [activeBank, setActiveBank] = useState("all");
  const [activeFilter, setActiveFilter] = useState("all");
  const [transactions, setTransactions] = useState(INITIAL_TXNS);
  const [chartData, setChartData] = useState(STATIC_AREA_DATA);
  const liveTimer = useRef(null);

  // ML Rules Engine State
  const [rules, setRules] = useState([
    { id: 1, name: "Velocity Anomaly", status: "Active", risk: "High", weight: "18.0" },
    { id: 2, name: "Geo-IP Mismatch", status: "Active", risk: "Critical", weight: "15.0" },
    { id: 3, name: "Device Fingerprint", status: "Learning", risk: "Medium", weight: "12.0" },
    { id: 4, name: "Behavior Biometrics", status: "Active", risk: "High", weight: "10.0" },
  ]);
  const [isRulesModalOpen, setIsRulesModalOpen] = useState(false);
  const [newRule, setNewRule] = useState({ name: "", risk: "Medium", weight: "10.0" });

  const toggleRuleStatus = (ruleId) => {
    setRules(prev => prev.map(r => 
      r.id === ruleId ? { ...r, status: r.status === "Active" ? "Learning" : "Active" } : r
    ));
  };

  const handleDeployRule = (e) => {
    e.preventDefault();
    if (!newRule.name) return;
    
    setRules(prev => [
      {
        id: Date.now(),
        name: newRule.name,
        weight: parseFloat(newRule.weight).toFixed(1),
        risk: newRule.risk,
        status: "Learning"
      },
      ...prev
    ]);
    setIsRulesModalOpen(false);
    setNewRule({ name: "", weight: "10.0", risk: "Medium" });
  };

  // When activeBank changes, load new data
  useEffect(() => {
    if (activeBank === "all") {
      setTransactions(INITIAL_TXNS);
      setChartData(STATIC_AREA_DATA);
    } else {
      const { transactions: newTxns, chartData: newChart } = generateBankData(activeBank);
      setTransactions(newTxns);
      setChartData(newChart);
    }
  }, [activeBank]);

  useEffect(() => {
    setMounted(true);
    let count = 0;
    // Live ML Stream simulation
    liveTimer.current = setInterval(() => {
      // If we are on a specific bank, we MUST use identical generation to that bank
      // To match `bank/[id].jsx`, we generate a standard txn but override ID
      const newTxn = genTxn(Date.now() + count++);
      
      // If we are on a specific bank, enforce the bank ID onto the transaction
      if (activeBank !== "all") {
        const selectedBank = BANKS.find(b => b.id === activeBank);
        newTxn.transactionId = `TXN-${selectedBank.id.toUpperCase()}-${Math.floor(Math.random() * 100000)}`;
      }

      setTransactions((prev) => {
        const next = [newTxn, ...prev].slice(0, 100); // Set to 100 to match bank/[id].jsx behavior
        return next;
      });
      
      // Dynamically bump the last hour in the chart to simulate live data
      setChartData(prev => {
        const newData = [...prev];
        const lastItem = { ...newData[newData.length - 1] };
        if (newTxn.action === 'approve') lastItem.approved += 1;
        if (newTxn.action === 'flag') lastItem.flagged += 1;
        if (newTxn.action === 'block') lastItem.blocked += 1;
        newData[newData.length - 1] = lastItem;
        return newData;
      });
      
    }, 3800); // 3800 ms to match bank/[id].jsx exact timer

    return () => clearInterval(liveTimer.current);
  }, [activeBank]); // Re-attach interval on bank change so the live transactions inherit the selected bank

  const filteredTxns = useMemo(() => {
    let filtered = transactions;
    if (activeBank !== "all") {
      // We don't filter out by the modulo trick anymore because the dataset *is* entirely the bank's data.
      // But just to make sure the Live ones are matching (since above we modify the ID), we won't filter out here.
      // We know they belong to the bank since we strictly set the transactions array.
    }
    if (activeFilter !== "all") {
      filtered = filtered.filter((t) => t.action === activeFilter);
    }
    return filtered;
  }, [transactions, activeBank, activeFilter]);

  // Derived KPIs
  const totalSecured = transactions.filter(t => t.action !== 'block').reduce((acc, t) => acc + t.amount, 0);
  const totalThreats = transactions.filter(t => t.action === 'flag').length;

  if (!mounted) return null;

  return (
    <div className="min-h-screen bg-[var(--color-deep-onyx)] text-white font-sans overflow-x-hidden">
      
      {/* Modal Overlay */}
      <AnimatePresence>
        {isRulesModalOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          >
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-[var(--color-onyx-surface)] border border-[var(--color-onyx-border)] rounded-2xl w-full max-w-md overflow-hidden shadow-2xl"
            >
              <div className="px-6 py-4 border-b border-[var(--color-onyx-border)] flex justify-between items-center bg-white/5">
                <h3 className="font-bold tracking-wider uppercase flex items-center gap-2">
                  <Shield className="w-4 h-4 text-[var(--color-cyber-yellow)]" />
                  Deploy New ML Rule
                </h3>
                <button onClick={() => setIsRulesModalOpen(false)} className="text-gray-400 hover:text-white transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>
              
              <form onSubmit={handleDeployRule} className="p-6 space-y-5">
                <div>
                  <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Rule Identification</label>
                  <input 
                    type="text" 
                    required
                    placeholder="e.g. Rapid Micro-Transactions"
                    value={newRule.name}
                    onChange={(e) => setNewRule({...newRule, name: e.target.value})}
                    className="w-full bg-black/50 border border-[var(--color-onyx-border)] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[var(--color-cyber-yellow)] transition-colors"
                  />
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Algorithm Weight</label>
                    <input 
                      type="number" 
                      step="0.1"
                      required
                      value={newRule.weight}
                      onChange={(e) => setNewRule({...newRule, weight: e.target.value})}
                      className="w-full bg-black/50 border border-[var(--color-onyx-border)] rounded-xl px-4 py-3 text-sm font-mono focus:outline-none focus:border-[var(--color-cyber-yellow)] transition-colors"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Risk Classification</label>
                    <select 
                      value={newRule.risk}
                      onChange={(e) => setNewRule({...newRule, risk: e.target.value})}
                      className="w-full bg-black/50 border border-[var(--color-onyx-border)] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[var(--color-cyber-yellow)] transition-colors appearance-none"
                    >
                      <option value="Critical">Critical</option>
                      <option value="High">High</option>
                      <option value="Medium">Medium</option>
                      <option value="Low">Low</option>
                    </select>
                  </div>
                </div>

                <div className="pt-4 border-t border-[var(--color-onyx-border)]">
                  <button 
                    type="submit"
                    className="w-full py-3 rounded-xl bg-[var(--color-cyber-yellow)] text-black font-bold uppercase tracking-wider hover:opacity-90 transition-opacity"
                  >
                    Inject Rule to Model
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Navbar */}
      <header className="sticky top-0 z-50 w-full border-b border-[var(--color-onyx-border)] bg-[rgba(10,10,11,0.8)] backdrop-blur-md px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[var(--color-cyber-yellow)] flex items-center justify-center shadow-[0_0_20px_rgba(253,224,71,0.3)]">
            <Shield className="w-6 h-6 text-black" />
          </div>
          <div>
            <p className="text-xs text-gray-500 font-mono">GLOBAL OVERSIGHT MATRIX</p>
          </div>
        </div>
        
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 text-xs font-bold">
            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            SYSTEM SECURE
          </div>
          <button 
            onClick={() => {
              Cookies.remove('token');
              localStorage.removeItem('user');
              router.push('/login');
            }}
            title="Logout"
            className="w-10 h-10 rounded-full bg-red-500/10 border border-red-500/20 flex items-center justify-center hover:bg-red-500/20 transition-colors group"
          >
            <Lock className="w-4 h-4 text-red-500 group-hover:scale-110 transition-transform" />
          </button>
        </div>
      </header>

      {/* Bank Selector Strip */}
      <div className="w-full bg-[var(--color-onyx-surface)] border-b border-[var(--color-onyx-border)] overflow-x-auto no-scrollbar">
        <div className="flex px-6 py-3 min-w-max gap-2">
          <button
            onClick={() => setActiveBank("all")}
            className={`px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-wider transition-all ${
              activeBank === "all" ? "bg-white text-black" : "text-gray-400 hover:bg-white/5"
            }`}
          >
            All Institutions
          </button>
          <div className="w-px h-8 bg-[var(--color-onyx-border)] mx-2 self-center" />
          {BANKS.map(bank => (
            <button
              key={bank.id}
              onClick={() => setActiveBank(bank.id)}
              className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-2 transition-all ${
                activeBank === bank.id ? "bg-white/10 shadow-inner" : "hover:bg-white/5"
              }`}
            >
              <span className="w-2 h-2 rounded-full shadow-lg" style={{ backgroundColor: bank.color }} />
              <span className={activeBank === bank.id ? "text-white" : "text-gray-400"}>{bank.name}</span>
            </button>
          ))}
        </div>
      </div>

      <main className="p-6 max-w-[1600px] mx-auto space-y-6">
        
        {/* ROW 1: KPI Glass Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: "Live Transactions Processed", value: transactions.length.toLocaleString(), change: "Syncing", color: "text-[var(--color-cyber-yellow)]", icon: Activity },
            { label: "Active Threat Vectors", value: totalThreats.toLocaleString(), change: "Monitored", color: "text-red-500", icon: AlertTriangle },
            { label: "Total Asset Value Secured", value: `₹${(totalSecured/100000).toFixed(1)}L`, change: "+Live", color: "text-emerald-500", icon: Database },
            { label: "Cross-Bank Synergy", value: "99.9%", change: "Optimal", color: "text-blue-400", icon: Globe },
          ].map((kpi, i) => (
            <div key={i} className="glass-card p-5 rounded-2xl relative overflow-hidden group">
              <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                <kpi.icon className="w-16 h-16" />
              </div>
              <p className="text-gray-400 text-xs font-semibold uppercase tracking-wider mb-2">{kpi.label}</p>
              <div className="flex items-end gap-3">
                <motion.p key={kpi.value} initial={{ scale: 1.1, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="text-3xl font-black">{kpi.value}</motion.p>
                <p className={`text-sm font-bold mb-1 ${kpi.color}`}>{kpi.change}</p>
              </div>
            </div>
          ))}
        </div>

        {/* ROW 2: Cross-Bank Comparison & Audit Log */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 glass-panel rounded-2xl p-6 border border-[var(--color-onyx-border)]">
            <h2 className="text-sm font-bold uppercase tracking-wider mb-6 flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[var(--color-cyber-yellow)]" />
              Cross-Bank Risk Comparison
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="text-gray-500 border-b border-[var(--color-onyx-border)]">
                    <th className="pb-3 font-medium">Institution</th>
                    <th className="pb-3 font-medium text-right">Volume (24h)</th>
                    <th className="pb-3 font-medium text-right">Threat Index</th>
                    <th className="pb-3 font-medium text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-onyx-border)]">
                  {BANKS.map((bank, index) => {
                    // Use index to create deterministic pseudo-random values so they are stable
                    const volume = Math.floor(((index * 13) % 50) + 10);
                    const threatIndex = ((index * 27) % 80) + 20;
                    const isSecure = ((index * 7) % 10) > 2;

                    return (
                      <tr key={bank.id} className="hover:bg-white/5 transition-colors">
                        <td className="py-4 flex items-center gap-3">
                          <div className="w-3 h-3 rounded-full" style={{ backgroundColor: bank.color }} />
                          <span className="font-semibold">{bank.name}</span>
                        </td>
                        <td className="py-4 text-right font-mono text-gray-300">
                          {volume}K
                        </td>
                        <td className="py-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <div className="w-24 h-1.5 bg-[var(--color-onyx-border)] rounded-full overflow-hidden">
                              <div 
                                className="h-full rounded-full" 
                                style={{ 
                                  width: `${threatIndex}%`,
                                  backgroundColor: isSecure ? 'var(--color-cyber-yellow)' : '#ef4444'
                                }} 
                              />
                            </div>
                          </div>
                        </td>
                        <td className="py-4 text-center">
                          {isSecure ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 uppercase">
                              Secure
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-red-500/10 text-red-500 border border-red-500/20 uppercase">
                              Review
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
          
          <div className="glass-panel rounded-2xl p-6 border border-[var(--color-onyx-border)] flex flex-col">
            <h2 className="text-sm font-bold uppercase tracking-wider mb-6 flex items-center gap-2">
              <Lock className="w-4 h-4 text-red-500" />
              Security Audit Log
            </h2>
            <div className="flex-1 overflow-y-auto space-y-4 pr-2 custom-scrollbar">
              {AUDIT_LOGS.map(log => (
                <div key={log.id} className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <div className={`w-2 h-2 rounded-full mt-1.5 ${log.status === 'success' ? 'bg-emerald-500' : 'bg-red-500 shadow-[0_0_10px_rgba(239,68,68,0.8)]'}`} />
                    <div className="w-px flex-1 bg-[var(--color-onyx-border)] my-1" />
                  </div>
                  <div className="pb-4">
                    <p className="text-xs text-gray-500 font-mono mb-1">{log.time}</p>
                    <p className="text-sm font-medium">{log.action}</p>
                    <p className="text-xs text-gray-400 mt-0.5">User: <span className="font-mono text-gray-300">{log.user}</span></p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ROW 3: ML Analytics & Geo Threat Map */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="glass-panel rounded-2xl p-6 border border-[var(--color-onyx-border)]">
            <h2 className="text-sm font-bold uppercase tracking-wider mb-2">ML Threat Prediction</h2>
            <p className="text-xs text-gray-500 mb-6">Real-time model confidence vs blocked threats</p>
            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="colorYellow" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--color-cyber-yellow)" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="var(--color-cyber-yellow)" stopOpacity={0}/>
                    </linearGradient>
                    <linearGradient id="colorRed" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#ef4444" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#ef4444" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="hour" stroke="#333" tick={{fill: '#666', fontSize: 10}} tickLine={false} />
                  <YAxis stroke="#333" tick={{fill: '#666', fontSize: 10}} tickLine={false} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: 'rgba(18,18,20,0.9)', border: '1px solid #333', borderRadius: '8px' }}
                    itemStyle={{ color: '#fff' }}
                  />
                  <Area type="monotone" dataKey="flagged" stroke="var(--color-cyber-yellow)" fillOpacity={1} fill="url(#colorYellow)" strokeWidth={2} isAnimationActive={false} />
                  <Area type="monotone" dataKey="blocked" stroke="#ef4444" fillOpacity={1} fill="url(#colorRed)" strokeWidth={2} isAnimationActive={false} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="glass-panel rounded-2xl p-6 border border-[var(--color-onyx-border)] relative overflow-hidden flex flex-col items-center justify-center">
            {/* Mock India Map Layering */}
            <div className="absolute inset-0 opacity-20 pointer-events-none flex items-center justify-center">
               <Globe className="w-96 h-96 text-white animate-pulse-slow" />
            </div>
            <h2 className="text-sm font-bold uppercase tracking-wider w-full text-left absolute top-6 left-6 z-10">Global India Threat Map</h2>
            
            <div className="relative z-10 w-full h-full flex items-center justify-center mt-8">
               <div className="relative w-64 h-64">
                 {/* Simulate map dots with bank colors */}
                 {BANKS.map((bank, i) => {
                   const top = `${Math.random() * 80 + 10}%`;
                   const left = `${Math.random() * 80 + 10}%`;
                   return (
                     <div 
                       key={bank.id} 
                       className="absolute rounded-full shadow-[0_0_15px_rgba(255,255,255,0.5)] animate-ping"
                       style={{ 
                         top, left, 
                         width: '8px', height: '8px', 
                         backgroundColor: bank.color,
                         animationDuration: `${Math.random() * 2 + 1}s` 
                       }} 
                     />
                   )
                 })}
                 <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-center">
                   <p className="text-3xl font-black text-[var(--color-cyber-yellow)] drop-shadow-[0_0_10px_rgba(253,224,71,0.5)]">10</p>
                   <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400">Nodes Active</p>
                 </div>
               </div>
            </div>
          </div>
        </div>

        {/* ROW 4 & 5: Live Fraud Feed & ML Rules */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          <div className="lg:col-span-3 glass-panel rounded-2xl border border-[var(--color-onyx-border)] overflow-hidden flex flex-col">
            <div className="px-6 py-4 border-b border-[var(--color-onyx-border)] flex justify-between items-center bg-[var(--color-onyx-surface)]/50">
              <h2 className="text-sm font-bold uppercase tracking-wider flex items-center gap-2">
                <Activity className="w-4 h-4 text-emerald-500" />
                Live Fraud Feed
              </h2>
              
              {/* Added Filter Controls */}
              <div className="flex items-center gap-1 bg-white/5 rounded-xl p-1">
                {[
                  { key: "all",     label: "All" },
                  { key: "approve", label: "Approved" },
                  { key: "flag",    label: "Suspicious" },
                  { key: "block",   label: "Blocked" },
                ].map(({ key, label }) => (
                  <button
                    key={key}
                    onClick={() => setActiveFilter(key)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                      activeFilter === key
                        ? "bg-[var(--color-cyber-yellow)] text-black shadow-sm"
                        : "text-gray-400 hover:text-white"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            
            <div className="overflow-x-auto max-h-[400px] overflow-y-auto custom-scrollbar">
              <table className="w-full text-left text-sm relative">
                <thead className="sticky top-0 bg-[var(--color-deep-onyx)] shadow-md z-10">
                  <tr className="text-gray-500 border-b border-[var(--color-onyx-border)]">
                    <th className="px-6 py-3 font-medium text-xs">TXN ID</th>
                    <th className="px-6 py-3 font-medium text-xs">Bank</th>
                    <th className="px-6 py-3 font-medium text-xs">Amount</th>
                    <th className="px-6 py-3 font-medium text-xs">ML Score</th>
                    <th className="px-6 py-3 font-medium text-xs">Triggered Rules</th>
                    <th className="px-6 py-3 font-medium text-xs text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-onyx-border)]">
                  <AnimatePresence>
                    {filteredTxns.slice(0, 50).map((txn, i) => {
                      // If a specific bank is active, all transactions belong to it.
                      // If 'all' is active, we distribute them visually.
                      const bank = activeBank !== "all" 
                        ? BANKS.find(b => b.id === activeBank)
                        : BANKS[i % BANKS.length];
                        
                      const isBlocked = txn.action === 'block';
                      const isFlagged = txn.action === 'flag';
                      return (
                        <motion.tr 
                          key={txn._id}
                          initial={{ opacity: 0, y: -10, backgroundColor: "rgba(255,255,255,0.1)" }}
                          animate={{ opacity: 1, y: 0, backgroundColor: "rgba(0,0,0,0)" }}
                          exit={{ opacity: 0, scale: 0.95 }}
                          className="hover:bg-white/5 transition-colors"
                        >
                          <td className="px-6 py-4 font-mono text-xs text-gray-400">{txn.transactionId}</td>
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-2">
                              <div className="w-2 h-2 rounded-full" style={{ backgroundColor: bank.color }} />
                              <span className="text-xs font-semibold">{bank.name.split(' ')[0]}</span>
                            </div>
                          </td>
                          <td className="px-6 py-4 font-mono font-medium">₹{txn.amount.toLocaleString()}</td>
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-2">
                              <span className={`text-xs font-mono font-bold ${isBlocked ? 'text-red-500' : isFlagged ? 'text-[var(--color-cyber-yellow)]' : 'text-emerald-500'}`}>
                                {txn.fraudScore}
                              </span>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex flex-col gap-1 max-w-[200px]">
                              {txn.triggeredRules.map((rule, idx) => (
                                <span key={idx} className="text-[10px] text-gray-400 truncate flex items-center gap-1">
                                  <span className="text-red-500">•</span> {rule}
                                </span>
                              ))}
                              {txn.triggeredRules.length === 0 && <span className="text-[10px] text-gray-600">None</span>}
                            </div>
                          </td>
                          <td className="px-6 py-4 text-right">
                            <span className={`inline-flex px-2 py-1 rounded text-[10px] font-bold uppercase border ${
                              isBlocked ? 'bg-red-500/10 text-red-500 border-red-500/20' : 
                              isFlagged ? 'bg-[rgba(253,224,71,0.1)] text-[var(--color-cyber-yellow)] border-[rgba(253,224,71,0.2)]' :
                              'bg-emerald-500/10 text-emerald-500 border-emerald-500/20'
                            }`}>
                              {txn.action}
                            </span>
                          </td>
                        </motion.tr>
                      );
                    })}
                  </AnimatePresence>
                </tbody>
              </table>
            </div>
          </div>

          <div className="glass-panel rounded-2xl p-6 border border-[var(--color-onyx-border)] flex flex-col">
            <h2 className="text-sm font-bold uppercase tracking-wider mb-4">ML Rules Engine</h2>
            <div className="space-y-4 max-h-[300px] overflow-y-auto custom-scrollbar pr-2 flex-grow">
              <AnimatePresence>
              {rules.map((rule) => (
                <motion.div 
                  key={rule.id} 
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="bg-[var(--color-onyx-surface)] border border-[var(--color-onyx-border)] p-3 rounded-xl flex items-center justify-between hover:border-[var(--color-cyber-yellow)]/30 transition-colors"
                >
                  <div>
                    <p className="text-xs font-bold text-white mb-0.5">{rule.name}</p>
                    <p className="text-[10px] text-gray-500 uppercase">Risk: <span className={rule.risk === 'Critical' ? 'text-red-500' : 'text-[var(--color-cyber-yellow)]'}>{rule.risk}</span></p>
                  </div>
                  <div 
                    onClick={() => toggleRuleStatus(rule.id)}
                    className={`w-10 h-5 rounded-full flex items-center px-1 cursor-pointer transition-colors ${rule.status === 'Active' ? 'bg-[var(--color-cyber-yellow)]' : 'bg-gray-600'}`}
                  >
                    <motion.div 
                      layout
                      className="w-3.5 h-3.5 rounded-full bg-black"
                      animate={{ x: rule.status === 'Active' ? 20 : 0 }}
                      transition={{ type: "spring", stiffness: 500, damping: 30 }}
                    />
                  </div>
                </motion.div>
              ))}
              </AnimatePresence>
            </div>
            <button 
              onClick={() => setIsRulesModalOpen(true)}
              className="w-full mt-6 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-bold uppercase tracking-widest transition-colors border border-[var(--color-onyx-border)]"
            >
              Manage Rules
            </button>
          </div>
        </div>

      </main>
    </div>
  );
}
