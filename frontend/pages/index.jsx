import { motion } from "framer-motion";
import { useRouter } from "next/router";
import { Shield, ArrowRight, Activity, Lock, Globe } from "lucide-react";

export default function Hero() {
  const router = useRouter();

  return (
    <div className="min-h-screen bg-[var(--color-deep-onyx)] overflow-hidden relative flex flex-col justify-between selection:bg-[var(--color-cyber-yellow)] selection:text-black">
      {/* Background elements */}
      <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] rounded-full bg-[var(--color-cyber-yellow)] opacity-5 blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] rounded-full bg-red-500 opacity-5 blur-[120px] pointer-events-none" />

      {/* Header */}
      <header className="relative z-10 w-full p-8 flex justify-between items-center max-w-7xl mx-auto">
        <div className="flex items-center gap-2">
          <Shield className="w-8 h-8 text-[var(--color-cyber-yellow)]" />
        </div>
        <button 
          onClick={() => router.push('/login')}
          className="group flex items-center gap-2 text-sm font-semibold text-white hover:text-[var(--color-cyber-yellow)] transition-colors px-4 py-2"
        >
          Access Portal
          <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
        </button>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 flex flex-col lg:flex-row items-center justify-center max-w-7xl mx-auto w-full px-8 gap-16">
        
        {/* Left text */}
        <div className="flex-1 space-y-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[rgba(253,224,71,0.1)] border border-[rgba(253,224,71,0.2)] text-[var(--color-cyber-yellow)] text-sm font-mono"
          >
            <span className="w-2 h-2 rounded-full bg-[var(--color-cyber-yellow)] animate-pulse" />
            LIVE THREAT DETECTION
          </motion.div>
          
          <motion.h1 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.1 }}
            className="text-6xl lg:text-8xl font-black text-white leading-[1.1] tracking-tighter"
          >
            Zero <span className="text-[var(--color-cyber-yellow)]">Fraud.</span><br/>
            Absolute <span className="text-transparent bg-clip-text bg-gradient-to-r from-gray-100 to-gray-500">Control.</span>
          </motion.h1>

          <motion.p 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.2 }}
            className="text-lg text-gray-400 max-w-xl leading-relaxed"
          >
            The next-generation fraud prevention matrix. Protecting India's top 10 banking infrastructures with real-time ML-driven threat nullification.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.3 }}
            className="flex gap-4 pt-4"
          >
            <button 
              onClick={() => router.push('/login')}
              className="px-8 py-4 bg-[var(--color-cyber-yellow)] hover:bg-yellow-300 text-black font-bold rounded-xl shadow-[0_0_40px_rgba(253,224,71,0.3)] transition-all flex items-center gap-2 animate-pulse-glow hover:scale-105 active:scale-95"
            >
              Enter Dashboard
              <Lock className="w-5 h-5" />
            </button>
          </motion.div>
        </div>

        {/* Right visualization */}
        <div className="flex-1 relative w-full flex justify-center items-center h-[500px]">
          {/* Liquid yellow core */}
          <div className="absolute w-[300px] h-[300px] bg-[var(--color-cyber-yellow)] rounded-full mix-blend-screen filter blur-[60px] opacity-20 animate-pulse" />
          
          {/* Floating Glassmorphic Blocked Txn Card */}
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: "spring", bounce: 0.4, duration: 1, delay: 0.5 }}
            className="glass-card relative z-20 w-full max-w-sm p-6 rounded-2xl animate-float border-l-4 border-l-red-500"
          >
            <div className="flex justify-between items-start mb-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-red-500/20 flex items-center justify-center">
                  <Activity className="w-5 h-5 text-red-500" />
                </div>
                <div>
                  <h3 className="text-white font-bold text-sm">Threat Intercepted</h3>
                  <p className="text-gray-400 text-xs font-mono">TXN-88492A-X</p>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-md bg-red-500/20 text-red-500 text-xs font-bold tracking-wider">
                BLOCKED
              </span>
            </div>
            
            <div className="space-y-4 mb-6">
              <div>
                <p className="text-gray-500 text-xs mb-1">Amount Attempted</p>
                <p className="text-2xl font-black font-mono text-white">₹8,45,000</p>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="glass-panel p-3 rounded-xl">
                  <p className="text-gray-500 text-[10px] uppercase mb-1">Origin</p>
                  <p className="text-white text-sm font-medium">St. Petersburg, RU</p>
                </div>
                <div className="glass-panel p-3 rounded-xl">
                  <p className="text-gray-500 text-[10px] uppercase mb-1">Target</p>
                  <p className="text-white text-sm font-medium">HDFC Bank</p>
                </div>
              </div>
            </div>

            <div className="w-full h-1 bg-white/10 rounded-full overflow-hidden">
              <div className="h-full bg-red-500 w-[98%]" />
            </div>
            <p className="text-red-500 text-xs mt-2 font-mono text-right">98% Fraud Probability</p>
          </motion.div>
        </div>

      </main>

      {/* Stats Strip */}
      <footer className="relative z-10 w-full border-t border-[var(--color-onyx-border)] bg-[rgba(10,10,11,0.8)] backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-8 py-6 grid grid-cols-2 md:grid-cols-4 gap-8">
          {[
            { label: "Active Nodes", value: "1,402", icon: Activity },
            { label: "Threats Blocked (24h)", value: "84,392", icon: Shield },
            { label: "Partner Banks", value: "10", icon: Lock },
            { label: "Global Ping", value: "12ms", icon: Globe },
          ].map((stat, i) => (
            <div key={i} className="flex flex-col">
              <div className="flex items-center gap-2 mb-2">
                <stat.icon className="w-4 h-4 text-[var(--color-cyber-yellow)]" />
                <span className="text-gray-500 text-xs font-mono uppercase tracking-wider">{stat.label}</span>
              </div>
              <span className="text-2xl font-bold text-white tracking-tight">{stat.value}</span>
            </div>
          ))}
        </div>
      </footer>
    </div>
  );
}
