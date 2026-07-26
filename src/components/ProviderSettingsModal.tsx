import React, { useState, useEffect } from 'react';
import { 
  X, 
  Settings, 
  Play, 
  ChevronUp, 
  ChevronDown, 
  ToggleLeft, 
  ToggleRight, 
  CheckCircle, 
  AlertTriangle, 
  Activity, 
  Zap,
  Info
} from 'lucide-react';

interface ProviderConfig {
  id: string;
  name: string;
  enabled: boolean;
  priority: number;
  status: "active" | "error" | "unconfigured";
  lastError: string;
  isDefault: boolean;
}

interface ProviderSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  triggerToast: (msg: string) => void;
}

export function ProviderSettingsModal({ isOpen, onClose, triggerToast }: ProviderSettingsModalProps) {
  const [providers, setProviders] = useState<ProviderConfig[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [testingId, setTestingId] = useState<string | null>(null);

  // Load configs on mount
  useEffect(() => {
    if (isOpen) {
      fetchProviders();
    }
  }, [isOpen]);

  const fetchProviders = async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/providers');
      const data = await res.json();
      if (data.success) {
        // Sort by priority initially
        const sorted = [...data.providers].sort((a, b) => a.priority - b.priority);
        setProviders(sorted);
      }
    } catch (err) {
      console.error('Failed to fetch providers:', err);
      triggerToast('لوکل نیٹ ورک میں مسئلہ پیش آیا۔');
    } finally {
      setIsLoading(false);
    }
  };

  // Move provider up in priority list
  const moveUp = (index: number) => {
    if (index === 0) return;
    const newList = [...providers];
    const temp = newList[index];
    newList[index] = newList[index - 1];
    newList[index - 1] = temp;

    // Recalculate priorities sequentially (1 to N)
    const reordered = newList.map((p, idx) => ({ ...p, priority: idx + 1 }));
    setProviders(reordered);
  };

  // Move provider down in priority list
  const moveDown = (index: number) => {
    if (index === providers.length - 1) return;
    const newList = [...providers];
    const temp = newList[index];
    newList[index] = newList[index + 1];
    newList[index + 1] = temp;

    const reordered = newList.map((p, idx) => ({ ...p, priority: idx + 1 }));
    setProviders(reordered);
  };

  // Toggle enable/disable
  const toggleEnabled = (id: string) => {
    const updated = providers.map(p => {
      if (p.id === id) {
        return { ...p, enabled: !p.enabled };
      }
      return p;
    });
    setProviders(updated);
  };

  // Test individual provider connection
  const testConnection = async (id: string) => {
    setTestingId(id);
    try {
      const res = await fetch('/api/providers/test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ id }),
      });
      const data = await res.json();
      
      // Reload providers to get updated status and error messages from server
      await fetchProviders();
      
      if (data.success) {
        triggerToast(`${providers.find(p => p.id === id)?.name}: ${data.message}`);
      } else {
        triggerToast(`ٹیسٹ ناکام: ${data.error || 'چابی غائب یا غیر فعال ہے۔'}`);
      }
    } catch (err) {
      console.error('Connection test failed:', err);
      triggerToast('سگنل فیل ہو گیا۔ ترتیبات چیک کریں۔');
    } finally {
      setTestingId(null);
    }
  };

  // Save current priority & toggle state back to Server API
  const handleSave = async () => {
    try {
      const res = await fetch('/api/providers', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ providers }),
      });
      const data = await res.json();
      if (data.success) {
        triggerToast('آواز کے انجن کی ترتیبات محفوظ ہو گئیں!');
        onClose();
      } else {
        triggerToast(`محفوظ کرنے میں مسئلہ: ${data.error}`);
      }
    } catch (err) {
      console.error('Failed to save configs:', err);
      triggerToast('سرور کے ساتھ رابطہ نہیں ہو سکا۔');
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fade-in">
      <div className="w-full max-w-3xl bg-slate-900/90 border border-white/15 rounded-3xl overflow-hidden shadow-2xl shadow-yellow-500/5 flex flex-col max-h-[90vh]">
        
        {/* Header section */}
        <div className="p-6 border-b border-white/15 flex items-center justify-between bg-white/5">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-yellow-400 text-slate-950 shadow-md">
              <Settings className="w-5 h-5 animate-spin-slow" />
            </div>
            <div>
              <h3 className="font-extrabold text-lg text-white">ملٹی پرووائیڈر آواز انجن مینیجر</h3>
              <p className="text-xs text-slate-400">ملٹیپل کلاؤڈ اور لوکل انجن کنفیگریشن اور آٹو فال بیک ترتیب</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Section */}
        <div className="p-6 overflow-y-auto space-y-4 flex-1 custom-scrollbar">
          {/* Guide Note Box */}
          <div className="p-4 rounded-2xl bg-white/5 border border-white/10 text-xs text-slate-300 space-y-2">
            <div className="flex items-center gap-2 font-bold text-yellow-400">
              <Info className="w-4 h-4" />
              <span>ترجیحی ترتیب (Priority Cascade Order):</span>
            </div>
            <p className="leading-relaxed">
              انجنوں کی اوپر سے نیچے کی ترتیب ان کی ترجیحات کو ظاہر کرتی ہے۔ اگر سب سے اوپر والا پرووائیڈر کسی خرابی یا کوٹے کی حد کی وجہ سے کام نہیں کرے گا، تو سسٹم خود بخود بغیر کسی توقف کے نیچے والے اگلے پرووائیڈر پر منتقل ہو جائے گا (Failover Cascade)۔
            </p>
          </div>

          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-16 gap-3">
              <div className="w-8 h-8 border-4 border-yellow-400/25 border-t-yellow-400 rounded-full animate-spin" />
              <span className="text-sm text-slate-400 font-bold">لوڈ ہو رہا ہے...</span>
            </div>
          ) : (
            <div className="space-y-3">
              {providers.map((p, idx) => {
                const isActive = p.status === 'active';
                const isErr = p.status === 'error';
                
                return (
                  <div 
                    key={p.id}
                    className={`p-4 rounded-2xl border transition-all duration-300 flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                      p.enabled 
                        ? 'bg-white/5 border-white/15' 
                        : 'bg-black/40 border-white/5 opacity-50'
                    }`}
                  >
                    {/* Left: Reordering and details */}
                    <div className="flex items-center gap-4 flex-1">
                      {/* Priority Action Buttons */}
                      <div className="flex flex-col gap-1.5">
                        <button
                          disabled={idx === 0}
                          onClick={() => moveUp(idx)}
                          className="p-1 rounded bg-white/5 hover:bg-white/10 text-slate-400 disabled:opacity-20 transition-colors cursor-pointer"
                          title="ترجیح بڑھائیں"
                        >
                          <ChevronUp className="w-4 h-4" />
                        </button>
                        <button
                          disabled={idx === providers.length - 1}
                          onClick={() => moveDown(idx)}
                          className="p-1 rounded bg-white/5 hover:bg-white/10 text-slate-400 disabled:opacity-20 transition-colors cursor-pointer"
                          title="ترجیح کم کریں"
                        >
                          <ChevronDown className="w-4 h-4" />
                        </button>
                      </div>

                      {/* Info & Badges */}
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-sm text-white">{p.name}</span>
                          <span className="text-[10px] bg-slate-800 text-slate-300 px-2.5 py-0.5 rounded-full font-bold">
                            ترجیح: #{idx + 1}
                          </span>
                          
                          {/* Live Status Badge */}
                          {p.enabled ? (
                            isActive ? (
                              <span className="text-[9px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-2 py-0.5 rounded-full font-bold flex items-center gap-1">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                                آن لائن
                              </span>
                            ) : isErr ? (
                              <span className="text-[9px] bg-rose-500/10 text-rose-400 border border-rose-500/20 px-2 py-0.5 rounded-full font-bold flex items-center gap-1">
                                <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
                                خرابی
                              </span>
                            ) : (
                              <span className="text-[9px] bg-amber-500/10 text-amber-400 border border-amber-500/20 px-2 py-0.5 rounded-full font-bold flex items-center gap-1">
                                <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                                اسٹینڈ بائی
                              </span>
                            )
                          ) : (
                            <span className="text-[9px] bg-slate-800 text-slate-500 border border-slate-700/30 px-2 py-0.5 rounded-full font-bold">
                              غیر فعال
                            </span>
                          )}
                        </div>

                        {/* Description / API key note */}
                        <div className="text-[10px] text-slate-400 mt-1 flex flex-col gap-1">
                          <span>آئی ڈی: <code className="font-mono text-yellow-300/80">{p.id}</code></span>
                          
                          {/* Display last error if any */}
                          {p.enabled && p.lastError && (
                            <p className="text-rose-300/90 font-medium bg-rose-950/20 px-2.5 py-1.5 rounded-xl border border-rose-500/20 mt-1 max-w-md break-words">
                              آخری خرابی: {p.lastError}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Right: Actions */}
                    <div className="flex items-center gap-3 justify-end">
                      {/* Connection Test */}
                      {p.enabled && (
                        <button
                          disabled={testingId !== null}
                          onClick={() => testConnection(p.id)}
                          className="px-3 py-1.5 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/20 border border-white/10 text-slate-200 hover:text-white transition-all flex items-center gap-1 disabled:opacity-40 cursor-pointer"
                        >
                          <Activity className={`w-3.5 h-3.5 ${testingId === p.id ? 'animate-pulse text-yellow-400' : ''}`} />
                          {testingId === p.id ? 'ٹیسٹنگ...' : 'ٹیسٹ کنکشن'}
                        </button>
                      )}

                      {/* Enable Toggle Button */}
                      <button
                        onClick={() => toggleEnabled(p.id)}
                        className="text-slate-300 hover:text-white transition-colors cursor-pointer"
                        title={p.enabled ? 'غیر فعال کریں' : 'فعال کریں'}
                      >
                        {p.enabled ? (
                          <ToggleRight className="w-10 h-10 text-yellow-400" />
                        ) : (
                          <ToggleLeft className="w-10 h-10 text-slate-500" />
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer section */}
        <div className="p-6 border-t border-white/15 flex items-center justify-between bg-white/5">
          <p className="text-[10px] text-slate-500">
            * تمام حساس API چابیاں سرور کے محفوظ خفیہ ماحول میں محفوظ ہوتی ہیں۔
          </p>
          <div className="flex gap-2">
            <button 
              onClick={onClose}
              className="px-5 py-2.5 rounded-2xl text-sm font-semibold bg-white/5 hover:bg-white/10 text-slate-300 transition-colors cursor-pointer"
            >
              منسوخ کریں
            </button>
            <button 
              onClick={handleSave}
              className="px-6 py-2.5 rounded-2xl text-sm font-black bg-gradient-to-r from-yellow-400 to-orange-500 hover:brightness-110 text-slate-950 transition-all shadow-lg shadow-orange-500/10 cursor-pointer"
            >
              ترتیبات محفوظ کریں
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
