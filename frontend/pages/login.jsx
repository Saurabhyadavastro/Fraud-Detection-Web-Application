import { useState, useEffect } from "react";
import { useRouter } from "next/router";
import { motion, AnimatePresence } from "framer-motion";
import { Shield, ShieldAlert, ArrowRight, Building2, User, ChevronDown } from "lucide-react";
import { BANKS } from "../lib/banks";
import Cookies from "js-cookie";

export default function Login() {
  const router = useRouter();
  const [role, setRole] = useState("user"); // "user" | "admin"
  const [selectedBankId, setSelectedBankId] = useState(BANKS[0].id);
  const [password, setPassword] = useState("");
  const [showToast, setShowToast] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  const selectedBank = BANKS.find(b => b.id === selectedBankId);

  const handleLogin = (e) => {
    e.preventDefault();
    
    // MOCK LOGIN FOR DEMO (Integrating with the new security system)
    let mockUser = null;

    if (role === "admin") {
      if (password === "ADMIN") {
        mockUser = { id: 'admin1', name: 'Admin User', email: 'admin@fraudshield.com', role: 'admin' };
        localStorage.setItem('user', JSON.stringify(mockUser));
        Cookies.set('token', 'mock-admin-token', { expires: 30 });
        router.push("/admin");
      } else {
        triggerToast();
      }
    } else {
      if (password === selectedBank.password) {
        mockUser = { id: `user-${selectedBank.id}`, name: `${selectedBank.name} Staff`, email: `staff@${selectedBank.id}.com`, role: 'user' };
        localStorage.setItem('user', JSON.stringify(mockUser));
        localStorage.setItem('lastBankId', selectedBank.id);
        Cookies.set('token', 'mock-user-token', { expires: 30 });
        router.push(`/bank/${selectedBank.id}`);
      } else {
        triggerToast();
      }
    }
  };

  const triggerToast = () => {
    setShowToast(true);
    setTimeout(() => setShowToast(false), 3000);
  };

  // Close dropdown on outside click
  useEffect(() => {
    const handleClick = () => setIsDropdownOpen(false);
    if (isDropdownOpen) {
      window.addEventListener("click", handleClick);
    }
    return () => window.removeEventListener("click", handleClick);
  }, [isDropdownOpen]);

  return (
    <div className="flex min-h-screen bg-[var(--color-deep-onyx)] text-white overflow-hidden">
      
      {/* Toast Notification */}
      <AnimatePresence>
        {showToast && (
          <motion.div
            initial={{ opacity: 0, y: -20, x: "-50%" }}
            animate={{ opacity: 1, y: 0, x: "-50%" }}
            exit={{ opacity: 0, y: -20, x: "-50%" }}
            className="fixed top-8 left-1/2 z-50 flex items-center gap-3 px-6 py-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-500 backdrop-blur-md shadow-[0_0_20px_rgba(239,68,68,0.2)]"
          >
            <ShieldAlert className="w-5 h-5" />
            <span className="font-semibold text-sm">Access Denied: Invalid Credentials</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Left Panel - Cyber Yellow Branding */}
      <div className="hidden lg:flex flex-1 bg-[var(--color-cyber-yellow)] text-black flex-col justify-between p-12 relative overflow-hidden">
        {/* Abstract graphics */}
        <div className="absolute top-[-20%] left-[-20%] w-[80%] h-[80%] rounded-full bg-white opacity-20 blur-[100px] pointer-events-none" />
        <div className="absolute bottom-10 right-10 opacity-10 pointer-events-none">
          <Shield className="w-96 h-96" />
        </div>

        <div className="relative z-10 flex items-center gap-2">
          <Shield className="w-8 h-8" />
        </div>

        <div className="relative z-10 max-w-lg">
          <h1 className="text-6xl font-black leading-[1.1] tracking-tighter mb-6">
            The nexus of <br/> secure transactions.
          </h1>
          <p className="text-xl font-medium opacity-80 leading-relaxed mb-12">
            Authenticate to access the neural network monitoring India's financial grid.
          </p>
          
          <div className="grid grid-cols-2 gap-6">
            <div className="bg-black/5 p-6 rounded-2xl">
              <p className="text-3xl font-black mb-1">10</p>
              <p className="text-sm font-semibold opacity-60">Partner Banks</p>
            </div>
            <div className="bg-black/5 p-6 rounded-2xl">
              <p className="text-3xl font-black mb-1">₹4T+</p>
              <p className="text-sm font-semibold opacity-60">Secured Daily</p>
            </div>
          </div>
        </div>

        <div className="relative z-10 text-sm font-semibold opacity-60">
          © {new Date().getFullYear()} All rights reserved.
        </div>
      </div>

      {/* Right Panel - Onyx Form */}
      <div className="flex-1 flex flex-col justify-center items-center p-8 relative">
        <div className="w-full max-w-md space-y-8">
          
          <div className="text-center">
            <h2 className="text-3xl font-bold mb-2">Welcome Back</h2>
            <p className="text-gray-400 text-sm">Enter your credentials to continue</p>
          </div>

          {/* Role Toggle */}
          <div className="flex p-1 bg-[var(--color-onyx-surface)] rounded-xl border border-[var(--color-onyx-border)]">
            <button
              type="button"
              onClick={() => setRole("user")}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-sm font-semibold rounded-lg transition-all ${
                role === "user" 
                  ? "bg-white text-black shadow-md" 
                  : "text-gray-400 hover:text-white"
              }`}
            >
              <Building2 className="w-4 h-4" />
              Bank User
            </button>
            <button
              type="button"
              onClick={() => setRole("admin")}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-sm font-semibold rounded-lg transition-all ${
                role === "admin" 
                  ? "bg-[var(--color-cyber-yellow)] text-black shadow-md" 
                  : "text-gray-400 hover:text-white"
              }`}
            >
              <Shield className="w-4 h-4" />
              Admin
            </button>
          </div>

          <form onSubmit={handleLogin} className="space-y-6">
            
            <AnimatePresence mode="wait">
              {role === "user" ? (
                <motion.div
                  key="user-form"
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-5"
                >
                  {/* Custom Bank Dropdown */}
                  <div className="space-y-2 relative">
                    <label className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Select Bank Institution</label>
                    <div 
                      className="w-full bg-[var(--color-onyx-surface)] border border-[var(--color-onyx-border)] rounded-xl p-4 flex items-center justify-between cursor-pointer hover:border-gray-600 transition-colors"
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsDropdownOpen(!isDropdownOpen);
                      }}
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shadow-lg" style={{ backgroundColor: selectedBank.color, color: 'white' }}>
                          {selectedBank.id.substring(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <p className="font-semibold text-sm">{selectedBank.name}</p>
                          <p className="text-xs text-gray-500">Est. {selectedBank.foundingYear} • Cap: ${selectedBank.marketCap}</p>
                        </div>
                      </div>
                      <ChevronDown className={`w-5 h-5 text-gray-400 transition-transform ${isDropdownOpen ? 'rotate-180' : ''}`} />
                    </div>

                    <AnimatePresence>
                      {isDropdownOpen && (
                        <motion.div
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: 10 }}
                          className="absolute z-50 top-full left-0 w-full mt-2 bg-[var(--color-onyx-surface)] border border-[var(--color-onyx-border)] rounded-xl shadow-2xl max-h-64 overflow-y-auto"
                        >
                          {BANKS.map(bank => (
                            <div 
                              key={bank.id}
                              className={`p-3 border-b border-[var(--color-onyx-border)] last:border-0 hover:bg-white/5 cursor-pointer flex items-center gap-3 transition-colors ${selectedBankId === bank.id ? 'bg-white/5' : ''}`}
                              onClick={() => {
                                setSelectedBankId(bank.id);
                                setIsDropdownOpen(false);
                              }}
                            >
                              <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shadow-lg shrink-0" style={{ backgroundColor: bank.color, color: 'white' }}>
                                {bank.id.substring(0, 2).toUpperCase()}
                              </div>
                              <div>
                                <p className="font-semibold text-sm text-white">{bank.name}</p>
                                <p className="text-xs text-gray-500">Est. {bank.foundingYear} • Cap: ${bank.marketCap}</p>
                              </div>
                            </div>
                          ))}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Access Key</label>
                    <input 
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full bg-[var(--color-onyx-surface)] border border-[var(--color-onyx-border)] rounded-xl px-4 py-3 text-white focus:outline-none focus:border-[var(--color-cyber-yellow)] transition-colors"
                      placeholder="Enter bank security code"
                      required
                    />
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="admin-form"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-5"
                >
                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Admin ID</label>
                    <div className="w-full bg-[var(--color-onyx-surface)] border border-[var(--color-onyx-border)] rounded-xl px-4 py-3 flex items-center gap-3">
                      <User className="w-5 h-5 text-gray-400" />
                      <input 
                        type="text"
                        defaultValue="SYS_ADMIN_01"
                        readOnly
                        className="bg-transparent border-none outline-none text-white w-full opacity-50 cursor-not-allowed"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Master Override Key</label>
                    <input 
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full bg-[var(--color-onyx-surface)] border border-[var(--color-onyx-border)] rounded-xl px-4 py-3 text-white focus:outline-none focus:border-[var(--color-cyber-yellow)] transition-colors"
                      placeholder="Enter admin password (hint: ADMIN)"
                      required
                    />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <button
              type="submit"
              className={`w-full py-4 rounded-xl font-bold flex items-center justify-center gap-2 transition-all hover:scale-[1.02] active:scale-[0.98] ${
                role === "admin"
                  ? "bg-[var(--color-cyber-yellow)] text-black hover:bg-yellow-300 shadow-[0_0_20px_rgba(253,224,71,0.2)]"
                  : "bg-white text-black hover:bg-gray-100"
              }`}
            >
              Authorize Access
              <ArrowRight className="w-5 h-5" />
            </button>
          </form>

        </div>
      </div>
    </div>
  );
}
