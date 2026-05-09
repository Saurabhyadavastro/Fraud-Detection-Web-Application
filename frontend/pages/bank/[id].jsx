import { useState, useEffect, useRef, useMemo } from "react";
import { useRouter } from "next/router";
import { Shield, ArrowLeft, LogOut, Activity, BarChart3, AlertTriangle, ShieldCheck, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import Cookies from "js-cookie";
import { BANKS } from "../../lib/banks";
import { INITIAL_TXNS, genTxn, generateBankData } from "../../lib/mockData";
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip, ResponsiveContainer, Cell,
} from "recharts";

const INITIAL_RULES = [
  { id: 1, name: "Velocity Anomaly (freq_spike)", weight: "18.0", status: "Active", risk: "Critical" },
  { id: 2, name: "High-Risk Country Routing", weight: "15.0", status: "Active", risk: "Critical" },
  { id: 3, name: "VPN / Proxy Gateway", weight: "12.0", status: "Active", risk: "High" },
  { id: 4, name: "Amount vs Average Spike", weight: "12.0", status: "Learning", risk: "Medium" },
  { id: 5, name: "New Account Flag", weight: "10.0", status: "Active", risk: "High" },
  { id: 6, name: "Unrecognized Device Fingerprint", weight: "6.0", status: "Active", risk: "Medium" },
];

export default function BankDashboard() {
  const router = useRouter();
  const { id } = router.query;
  const [mounted, setMounted] = useState(false);
  const [bank, setBank] = useState(null);
  
  // Navigation State
  const [activeTab, setActiveTab] = useState("overview"); // "overview" | "analytics" | "rules"
  
  // Data State
  const [transactions, setTransactions] = useState([]);
  const [chartData, setChartData] = useState([]);
  const [activeFilter, setActiveFilter] = useState("all");
  const liveTimer = useRef(null);

  // Rules Engine State
  const [rules, setRules] = useState(INITIAL_RULES);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newRule, setNewRule] = useState({ name: "", weight: "10.0", risk: "Medium" });

  useEffect(() => {
    if (id) {
      const foundBank = BANKS.find(b => b.id === id);
      if (foundBank) {
        setBank(foundBank);
        // Generate unique data for this specific bank
        const { transactions: bankTxns, chartData: bankCharts } = generateBankData(id);
        setTransactions(bankTxns);
        
        // Only set chart data if it hasn't been set yet to avoid overriding STATIC_AREA_DATA if still needed elsewhere
        // We will just directly update the state for the AreaChart
        setChartData(bankCharts);
      } else {
        router.push("/login");
      }
    }
    setMounted(true);
  }, [id, router]);

  useEffect(() => {
    if (!mounted || !bank) return;
    
    let count = 0;
    liveTimer.current = setInterval(() => {
      const newTxn = genTxn(Date.now() + count++);
      
      // Enforce the bank ID onto the dynamically generated transaction so it identically matches admin.jsx logic
      newTxn.transactionId = `TXN-${bank.id.toUpperCase()}-${Math.floor(Math.random() * 100000)}`;

      setTransactions((prev) => {
        const next = [newTxn, ...prev].slice(0, 100);
        return next;
      });
      
      setChartData(prev => {
        const newData = [...prev];
        const lastItem = { ...newData[newData.length - 1] };
        if (newTxn.action === 'approve') lastItem.approved += 1;
        if (newTxn.action === 'flag') lastItem.flagged += 1;
        if (newTxn.action === 'block') lastItem.blocked += 1;
        newData[newData.length - 1] = lastItem;
        return newData;
      });
      
    }, 3800);

    return () => clearInterval(liveTimer.current);
  }, [mounted, bank]);

  const filteredTxns = useMemo(() => {
    if (activeFilter === "all") return transactions;
    return transactions.filter(t => t.action === activeFilter);
  }, [transactions, activeFilter]);

  // Derived KPIs
  const totalProcessed = transactions.reduce((acc, t) => acc + t.amount, 0);
  const totalBlocked = transactions.filter(t => t.action === 'block').length;
  const totalFlagged = transactions.filter(t => t.action === 'flag').length;

  // Rules Handlers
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
        status: "Learning" // New rules start in learning mode
      },
      ...prev
    ]);
    setIsModalOpen(false);
    setNewRule({ name: "", weight: "10.0", risk: "Medium" });
  };

  if (!mounted || !bank) return null;

  return (
    <div 
      className="min-h-screen bg-[var(--color-deep-onyx)] text-white font-sans"
      style={{ '--bank-color': bank.color }}
    >
      {/* Modal Overlay */}
      <AnimatePresence>
        {isModalOpen && (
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
                  <Shield className="w-4 h-4 text-[var(--bank-color)]" />
                  Deploy New Model Rule
                </h3>
                <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-white transition-colors">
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
                    className="w-full bg-black/50 border border-[var(--color-onyx-border)] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[var(--bank-color)] transition-colors"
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
                      className="w-full bg-black/50 border border-[var(--color-onyx-border)] rounded-xl px-4 py-3 text-sm font-mono focus:outline-none focus:border-[var(--bank-color)] transition-colors"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Risk Classification</label>
                    <select 
                      value={newRule.risk}
                      onChange={(e) => setNewRule({...newRule, risk: e.target.value})}
                      className="w-full bg-black/50 border border-[var(--color-onyx-border)] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[var(--bank-color)] transition-colors appearance-none"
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
                    className="w-full py-3 rounded-xl bg-[var(--bank-color)] text-black font-bold uppercase tracking-wider hover:opacity-90 transition-opacity"
                  >
                    Inject Rule to Model
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Sidebar Layout */}
      <div className="flex h-screen overflow-hidden">
        
        {/* Sidebar */}
        <aside className="w-64 border-r border-[var(--color-onyx-border)] bg-[rgba(10,10,11,0.95)] flex flex-col justify-between hidden md:flex relative z-10">
          {/* Dynamic Bank Gradient Glow */}
          <div className="absolute top-0 left-0 w-full h-32 opacity-20 pointer-events-none" style={{ background: `linear-gradient(180deg, var(--bank-color) 0%, transparent 100%)` }} />
          
          <div>
            <div className="p-6 border-b border-[var(--color-onyx-border)]">
              <div className="flex items-center gap-3 mb-6 cursor-pointer hover:opacity-80 transition-opacity" onClick={() => router.push('/')}>
                <Shield className="w-6 h-6 text-[var(--bank-color)]" />
              </div>
              
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center text-sm font-bold shadow-lg" style={{ backgroundColor: 'var(--bank-color)' }}>
                  {bank.id.substring(0, 2).toUpperCase()}
                </div>
                <div>
                  <h2 className="text-sm font-bold leading-tight">{bank.name}</h2>
                  <p className="text-[10px] text-gray-500 uppercase tracking-widest">Protected Node</p>
                </div>
              </div>
            </div>

            <nav className="p-4 space-y-2">
              <button 
                onClick={() => setActiveTab("overview")}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-semibold text-sm transition-colors border ${
                  activeTab === "overview" ? "bg-white/10 text-white border-white/5" : "hover:bg-white/5 text-gray-400 border-transparent"
                }`}
                style={activeTab === "overview" ? { boxShadow: `inset 4px 0 0 0 var(--bank-color)` } : {}}
              >
                <Activity className={`w-4 h-4 ${activeTab === "overview" ? "text-[var(--bank-color)]" : ""}`} />
                Live Overview
              </button>
              
              <button 
                onClick={() => setActiveTab("analytics")}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-semibold text-sm transition-colors border ${
                  activeTab === "analytics" ? "bg-white/10 text-white border-white/5" : "hover:bg-white/5 text-gray-400 border-transparent"
                }`}
                style={activeTab === "analytics" ? { boxShadow: `inset 4px 0 0 0 var(--bank-color)` } : {}}
              >
                <BarChart3 className={`w-4 h-4 ${activeTab === "analytics" ? "text-[var(--bank-color)]" : ""}`} />
                Analytics
              </button>
              
              <button 
                onClick={() => setActiveTab("rules")}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-semibold text-sm transition-colors border ${
                  activeTab === "rules" ? "bg-white/10 text-white border-white/5" : "hover:bg-white/5 text-gray-400 border-transparent"
                }`}
                style={activeTab === "rules" ? { boxShadow: `inset 4px 0 0 0 var(--bank-color)` } : {}}
              >
                <AlertTriangle className={`w-4 h-4 ${activeTab === "rules" ? "text-[var(--bank-color)]" : ""}`} />
                Threat Rules
              </button>
            </nav>
          </div>

          <div className="p-4 border-t border-[var(--color-onyx-border)]">
            <button 
              onClick={() => {
                Cookies.remove('token');
                localStorage.removeItem('user');
                router.push('/login');
              }}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-xl hover:bg-red-500/10 hover:text-red-500 text-gray-400 font-semibold text-sm transition-colors"
            >
              <LogOut className="w-4 h-4" />
              Disconnect
            </button>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 overflow-y-auto custom-scrollbar relative z-0">
          
          <header className="sticky top-0 z-40 bg-[rgba(10,10,11,0.8)] backdrop-blur-md border-b border-[var(--color-onyx-border)] px-8 py-4 flex justify-between items-center">
            <div className="flex items-center gap-4">
              <button className="md:hidden p-2 rounded-lg bg-white/5" onClick={() => router.push('/login')}>
                <ArrowLeft className="w-5 h-5" />
              </button>
              <h1 className="text-lg font-bold">
                {activeTab === "overview" && "Node Oversight"}
                {activeTab === "analytics" && "Deep Analytics Suite"}
                {activeTab === "rules" && "ML Rules Engine"}
              </h1>
            </div>
            
            <div className="flex items-center gap-4">
              <div className="px-3 py-1 rounded-full border border-[var(--bank-color)] bg-[var(--bank-color)]/10 text-xs font-bold flex items-center gap-2" style={{ color: 'var(--bank-color)' }}>
                <span className="w-2 h-2 rounded-full animate-pulse" style={{ backgroundColor: 'var(--bank-color)' }} />
                Sync Active
              </div>
            </div>
          </header>

          <div className="p-8 space-y-8 max-w-7xl mx-auto">
            
            {/* ── LIVE OVERVIEW TAB ────────────────────────────────────────── */}
            {activeTab === "overview" && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-8">
                {/* KPI Row */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {[
                    { label: "Total Asset Volume Processed", value: `₹${(totalProcessed/100000).toFixed(1)}L`, icon: Activity },
                    { label: "Threats Nullified", value: totalBlocked, icon: ShieldCheck },
                    { label: "High-Risk Flags", value: totalFlagged, icon: AlertTriangle },
                  ].map((kpi, i) => (
                    <div key={i} className="glass-panel p-6 rounded-2xl relative overflow-hidden group border border-[var(--color-onyx-border)] hover:border-[var(--bank-color)]/50 transition-colors">
                      <div className="absolute -right-4 -bottom-4 opacity-10 group-hover:opacity-20 transition-opacity" style={{ color: 'var(--bank-color)' }}>
                        <kpi.icon className="w-24 h-24" />
                      </div>
                      <p className="text-gray-400 text-xs font-semibold uppercase tracking-wider mb-2">{kpi.label}</p>
                      <motion.p key={kpi.value} initial={{ scale: 1.1, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="text-4xl font-black text-white tracking-tight">{kpi.value}</motion.p>
                    </div>
                  ))}
                </div>

                {/* Live Transactions */}
                <div className="glass-panel rounded-2xl border border-[var(--color-onyx-border)] overflow-hidden">
                  <div className="px-6 py-5 border-b border-[var(--color-onyx-border)] bg-[rgba(255,255,255,0.02)] flex justify-between items-center">
                    <h2 className="text-sm font-bold uppercase tracking-wider flex items-center gap-2">
                      <Activity className="w-4 h-4" style={{ color: 'var(--bank-color)' }} />
                      Live Intercept Feed
                    </h2>
                    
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
                              ? "bg-[var(--bank-color)] text-black shadow-sm"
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
                          <th className="px-6 py-4 font-medium text-xs">TXN ID</th>
                          <th className="px-6 py-4 font-medium text-xs">Amount</th>
                          <th className="px-6 py-4 font-medium text-xs">Location</th>
                          <th className="px-6 py-4 font-medium text-xs">Triggered Rules</th>
                          <th className="px-6 py-4 font-medium text-xs">Risk Score</th>
                          <th className="px-6 py-4 font-medium text-xs text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--color-onyx-border)]">
                        <AnimatePresence>
                          {filteredTxns.slice(0, 50).map((txn) => {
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
                                <td className="px-6 py-4 font-mono font-medium">₹{txn.amount.toLocaleString()}</td>
                                <td className="px-6 py-4 text-gray-400 text-xs">{txn.locationCity}, IN</td>
                                <td className="px-6 py-4">
                                  <div className="flex flex-col gap-1 max-w-[200px]">
                                    {txn.triggeredRules.map((rule, idx) => (
                                      <span key={idx} className="text-[10px] text-gray-400 truncate flex items-center gap-1">
                                        <span style={{ color: 'var(--bank-color)' }}>•</span> {rule}
                                      </span>
                                    ))}
                                    {txn.triggeredRules.length === 0 && <span className="text-[10px] text-gray-600">None</span>}
                                  </div>
                                </td>
                                <td className="px-6 py-4">
                                  <div className="flex items-center gap-2">
                                    <span className={`text-xs font-mono font-bold ${isBlocked ? 'text-red-500' : ''}`} style={{ color: !isBlocked ? 'var(--bank-color)' : undefined }}>
                                      {txn.fraudScore}
                                    </span>
                                  </div>
                                </td>
                                <td className="px-6 py-4 text-right">
                                  <span className={`inline-flex px-2 py-1 rounded text-[10px] font-bold uppercase border ${
                                    isBlocked ? 'bg-red-500/10 text-red-500 border-red-500/20' : 
                                    isFlagged ? 'bg-white/10 text-white border-white/20' :
                                    'bg-white/10 text-white border-white/20'
                                  }`} style={!isBlocked ? { backgroundColor: 'color-mix(in srgb, var(--bank-color) 15%, transparent)', color: 'var(--bank-color)', borderColor: 'color-mix(in srgb, var(--bank-color) 30%, transparent)' } : {}}>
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
              </motion.div>
            )}

            {/* ── ANALYTICS TAB ──────────────────────────────────────────────── */}
            {activeTab === "analytics" && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
                <div className="glass-panel rounded-2xl p-6 border border-[var(--color-onyx-border)]">
                  <div className="flex justify-between items-center mb-6">
                    <h2 className="text-sm font-bold uppercase tracking-wider">Transaction Volume Analysis</h2>
                    <div className="flex gap-2 text-[10px] font-bold uppercase tracking-widest text-gray-500">
                      <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--bank-color)' }}/> Approved</span>
                      <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-red-500"/> Blocked</span>
                    </div>
                  </div>
                  <div className="h-[400px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={chartData}>
                        <defs>
                          <linearGradient id="colorBank" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="var(--bank-color)" stopOpacity={0.4}/>
                            <stop offset="95%" stopColor="var(--bank-color)" stopOpacity={0}/>
                          </linearGradient>
                          <linearGradient id="colorRedBank" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#ef4444" stopOpacity={0.4}/>
                            <stop offset="95%" stopColor="#ef4444" stopOpacity={0}/>
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                        <XAxis dataKey="hour" stroke="#333" tick={{fill: '#666', fontSize: 10}} tickLine={false} axisLine={false} />
                        <YAxis stroke="#333" tick={{fill: '#666', fontSize: 10}} tickLine={false} axisLine={false} />
                        <Tooltip 
                          contentStyle={{ backgroundColor: 'rgba(18,18,20,0.9)', border: '1px solid #333', borderRadius: '8px' }}
                          itemStyle={{ color: '#fff' }}
                        />
                        <Area type="monotone" dataKey="approved" stroke="var(--bank-color)" fillOpacity={1} fill="url(#colorBank)" strokeWidth={3} isAnimationActive={false} />
                        <Area type="monotone" dataKey="blocked" stroke="#ef4444" fillOpacity={1} fill="url(#colorRedBank)" strokeWidth={2} isAnimationActive={false} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="glass-panel rounded-2xl p-6 border border-[var(--color-onyx-border)]">
                  <h2 className="text-sm font-bold uppercase tracking-wider mb-2">Score Distribution (Sample)</h2>
                  <p className="text-xs text-gray-500 mb-6">Categorisation of the last 100 transactions</p>
                  <div className="h-[300px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={[
                        { range: "0–20",  count: transactions.filter(t => t.fraudScore <= 20).length, color: "var(--bank-color)" },
                        { range: "21–40", count: transactions.filter(t => t.fraudScore > 20 && t.fraudScore <= 40).length, color: "var(--bank-color)" },
                        { range: "41–60", count: transactions.filter(t => t.fraudScore > 40 && t.fraudScore <= 60).length, color: "var(--bank-color)" },
                        { range: "61–80", count: transactions.filter(t => t.fraudScore > 60 && t.fraudScore <= 80).length, color: "var(--color-cyber-yellow)" },
                        { range: "81–100",count: transactions.filter(t => t.fraudScore > 80).length,  color: "#ef4444" },
                      ]}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                        <XAxis dataKey="range" stroke="#333" tick={{fill: '#666', fontSize: 10}} tickLine={false} axisLine={false} />
                        <YAxis stroke="#333" tick={{fill: '#666', fontSize: 10}} tickLine={false} axisLine={false} />
                        <Tooltip 
                          contentStyle={{ backgroundColor: 'rgba(18,18,20,0.9)', border: '1px solid #333', borderRadius: '8px' }}
                          cursor={{ fill: 'rgba(255,255,255,0.05)' }}
                        />
                        <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                          {[0,1,2,3,4].map((i) => (
                            <Cell key={i} fill={["color-mix(in srgb, var(--bank-color) 80%, transparent)","color-mix(in srgb, var(--bank-color) 80%, transparent)","color-mix(in srgb, var(--bank-color) 80%, transparent)","#fde047","#ef4444"][i]} opacity={0.8} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </motion.div>
            )}

            {/* ── THREAT RULES TAB ───────────────────────────────────────────── */}
            {activeTab === "rules" && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
                <div className="glass-panel rounded-2xl p-8 border border-[var(--color-onyx-border)]">
                  <div className="flex items-center justify-between mb-8">
                    <div>
                      <h2 className="text-xl font-bold mb-1">ML Rules Configuration</h2>
                      <p className="text-sm text-gray-400">Node-specific overrides for the core threat model.</p>
                    </div>
                    <button 
                      onClick={() => setIsModalOpen(true)}
                      className="px-6 py-3 rounded-xl bg-[var(--bank-color)] text-black font-bold text-sm hover:opacity-90 transition-opacity"
                    >
                      Deploy New Rule
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <AnimatePresence>
                      {rules.map((rule) => (
                        <motion.div 
                          key={rule.id}
                          initial={{ opacity: 0, scale: 0.95 }}
                          animate={{ opacity: 1, scale: 1 }}
                          className="bg-[var(--color-onyx-surface)] border border-[var(--color-onyx-border)] p-6 rounded-xl flex flex-col justify-between hover:border-[var(--bank-color)]/30 transition-colors"
                        >
                          <div className="flex justify-between items-start mb-4">
                            <div>
                              <p className="font-bold text-white mb-1">{rule.name}</p>
                              <p className="text-xs text-gray-500 uppercase">Weight: <span className="font-mono text-gray-300">{rule.weight}</span></p>
                            </div>
                            <div className={`px-2 py-1 rounded text-[10px] font-bold uppercase border ${
                              rule.risk === 'Critical' ? 'bg-red-500/10 text-red-500 border-red-500/20' : 
                              rule.risk === 'High' ? 'bg-[rgba(253,224,71,0.1)] text-[var(--color-cyber-yellow)] border-[rgba(253,224,71,0.2)]' :
                              rule.risk === 'Medium' ? 'bg-blue-500/10 text-blue-400 border-blue-500/20' :
                              'bg-white/10 text-white border-white/20'
                            }`}>
                              {rule.risk}
                            </div>
                          </div>
                          <div className="flex justify-between items-center mt-4 pt-4 border-t border-[var(--color-onyx-border)]">
                            <span className="text-xs text-gray-400 font-medium">Status: <span className={rule.status === 'Active' ? 'text-emerald-500' : 'text-[var(--color-cyber-yellow)]'}>{rule.status}</span></span>
                            <div 
                              onClick={() => toggleRuleStatus(rule.id)}
                              className={`w-10 h-5 rounded-full flex items-center px-1 cursor-pointer transition-colors ${rule.status === 'Active' ? 'bg-[var(--bank-color)]' : 'bg-gray-600'}`}
                            >
                              <motion.div 
                                layout
                                className="w-3.5 h-3.5 rounded-full bg-black"
                                animate={{ x: rule.status === 'Active' ? 20 : 0 }}
                                transition={{ type: "spring", stiffness: 500, damping: 30 }}
                              />
                            </div>
                          </div>
                        </motion.div>
                      ))}
                    </AnimatePresence>
                  </div>
                </div>
              </motion.div>
            )}

          </div>
        </main>
      </div>
    </div>
  );
}
