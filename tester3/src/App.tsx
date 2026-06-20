import React, { useState, useRef, useEffect, useCallback } from "react";
import { TypingText } from "./components/TypingText";
import { motion, AnimatePresence } from "motion/react";
import { 
  Send, ExternalLink, CheckCircle2, Sparkles, Info, Circle, Check, TrendingUp, 
  ShieldAlert, Terminal, Activity, History, RotateCcw, RefreshCcw, Book 
} from "lucide-react";
import { 
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area 
} from "recharts";

const beep = (f: number, d: number, v: number = 0.05) => {
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(f, ctx.currentTime);
    g.gain.setValueAtTime(v, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + d);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + d);
  } catch {}
};

export default function App() {
  const [ipt, setIpt] = useState("");
  const [loading, setLoading] = useState(false);
  const [ans, setAns] = useState<string | null>(null);
  const [tp, setTp] = useState<"text" | "chart">("text");
  const [err, setErr] = useState(false);
  const [hints, setHints] = useState<string[]>([]);
  const [sel, setSel] = useState(0);
  const [cnt, setCnt] = useState<number | null>(null);
  const [sid, setSid] = useState<string | null>(null);
  const [adm, setAdm] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [img, setImg] = useState<string | null>(null);
  const [hist, setHist] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);
  const [prog, setProg] = useState(0);

  const cmdMap: Record<string, any> = {
    "/show": ["profile", "staff", "members", "matches", "check <user>", "status <user>", "report ban <user> <reason>", "report mute <user> <reason>", "unreport <user>"],
    "/open": ["forum", "note", "member", "announcement"],
    "/create": ["forum"],
    "/chart": ["members"],
    "/login": ["<name> <password>"],
    "/logout": [],
    "/clear": [],
    "/help": []
  };

  const alias: Record<string, string> = {
    "s": "/show staff", "p": "/show profile", "mt": "/show matches", "c": "/show check ", "stt": "/show status ",
    "b": "/show report ban ", "mu": "/show report mute ", "u": "/show unreport ", "h": "/help",
    "f": "/open forum", "n": "/open note", "mem": "/open member", "a": "/open announcement"
  };

  const toast = (m: string) => {
    setMsg(m);
    beep(880, 0.1, 0.1);
    setTimeout(() => setMsg(null), 3000);
  };

  const gets = useCallback(async () => {
    setBusy(true);
    try {
      const r = await fetch("/api/stats");
      if (!r.ok) throw new Error(`${r.status}`);
      const d = await r.json();
      if (d.current !== undefined) setCnt(d.current);
      if (d.history) setHist(d.history);
    } catch (e: any) {
      console.error("Sync fail:", e.message);
    } finally {
      setBusy(false);
    }
  }, []);

  const getChart = useCallback(() => gets(), [gets]);

  useEffect(() => {
    gets();
    const t = setInterval(gets, 60000);
    return () => clearInterval(t);
  }, [gets]);

  useEffect(() => {
    if (ipt.startsWith("/")) {
      const p = ipt.split(" ");
      if (p.length === 1) {
        setHints(Object.keys(cmdMap).filter(c => c.toLowerCase().startsWith(ipt.toLowerCase())));
      } else if (cmdMap[p[0]]) {
        const arg = p.slice(1).join(" ");
        setHints(cmdMap[p[0]].filter((s: string) => s.toLowerCase().startsWith(arg.toLowerCase()) || s.startsWith("<")).map((s: string) => `${p[0]} ${s}`));
      }
      setSel(0);
    } else setHints([]);
  }, [ipt]);

  const onKey = (e: React.KeyboardEvent) => {
    if (hints.length > 0) {
      if (e.key === "ArrowUp") { beep(440, 0.05); e.preventDefault(); setSel(p => (p - 1 + hints.length) % hints.length); }
      else if (e.key === "ArrowDown") { beep(440, 0.05); e.preventDefault(); setSel(p => (p + 1) % hints.length); }
      else if ((e.key === "Tab" || e.key === "Enter") && ipt.startsWith("/") && hints[sel] !== ipt) {
        e.preventDefault(); setIpt(hints[sel]); setHints([]); beep(660, 0.05);
      }
    }
  };

  const send = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!ipt.trim()) return;
    beep(1000, 0.1);
    let c = ipt.trim();
    const orig = c;
    if (alias[c.toLowerCase()]) c = alias[c.toLowerCase()];
    setIpt(""); setHints([]);
    if (c.toLowerCase() === "/clear") { setAns(null); setImg(null); setErr(false); setTp("text"); return; }
    if (c.toLowerCase() === "/help") {
      setAns("LỆNH:\n/show [profile|staff|members|matches]\n/open [forum|note|member|announcement]\n/create forum\n/chart members\n/login\n/logout\n/clear");
      setTp("text"); setErr(false); return;
    }
    if (c.toLowerCase().startsWith("/open")) {
      const t = c.split(" ")[1]?.toLowerCase();
      const l: any = { forum: "independence-group", note: "independence-group", member: "independence-group", announcement: "independence-group" };
      if (t) { 
        let path = t + "s";
        if (t === "announcement") path = "announcements";
        if (t === "forum") path = "forum"; 
        window.open(`https://www.chess.com/clubs/${path}/independence-group`, "_blank"); 
        setAns(`OPEN: ${t.toUpperCase()}`); 
        setTp("text"); 
        setErr(false); 
        return; 
      }
    }
    if (c.toLowerCase() === "/create forum") { window.open("https://www.chess.com/forum/post?gid=964646", "_blank"); setAns("EXEC OK"); setTp("text"); setErr(false); return; }
    if (!orig.startsWith("/") && !alias[orig.toLowerCase()]) { setAns(`Lệnh "${orig}" sai.`); setErr(true); setImg(null); setTp("text"); beep(220, 0.2, 0.1); return; }
    setLoading(true); setErr(false); setAns(null); setImg(null); setProg(0);
    const pi = setInterval(() => setProg(p => p < 99 ? p + Math.floor(Math.random() * 15) : 99), 100);
    try {
      const r = await fetch("/api/command", { 
        method: "POST", 
        headers: { "Content-Type": "application/json" }, 
        body: JSON.stringify({ command: c, sessionId: sid }) 
      });
      if (!r.ok) {
        const text = await r.text();
        throw new Error(`${r.status}: ${text || 'Unknown Error'}`);
      }
      const d = await r.json();
      setProg(100);
      setTimeout(() => {
        setAns(d.text || "OK"); setTp(d.type || "text");
        if (d.image) setImg(d.image);
        if (d.type === "chart") getChart(); else gets();
        if (d.sessionId !== undefined) {
          setSid(d.sessionId);
          if (d.sessionId) { setAdm(d.text.match(/ADMIN ([^!]+)!/)?.[1] || "Admin"); toast("ADMIN IN"); }
          else { setAdm(null); toast("OUT"); }
        }
      }, 200);
      beep(880, 0.1);
    } catch (e: any) { 
      setAns(`LỖI KẾT NỐI\n${e.message}`); 
      setErr(true); 
      beep(220, 0.2, 0.1); 
    } finally { 
      clearInterval(pi); 
      setLoading(false); 
    }
  };

  return (
    <div className="min-h-screen bg-[#050505] text-gray-200 flex items-center justify-center p-4 selection:bg-[#81b64c] selection:text-black">
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-1/4 -left-20 w-[500px] h-[500px] bg-[#81b64c]/10 rounded-full blur-[120px] animate-pulse" />
        <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-20 pointer-events-none" />
      </div>
      <div className="w-full max-w-[360px] bg-[#0c0c0c]/80 backdrop-blur-3xl border border-white/10 rounded-3xl overflow-hidden shadow-[0_0_50px_-12px_rgba(129,182,76,0.3)] flex flex-col h-[640px] relative z-10 transition-all">
        <div className="p-5 border-b border-white/5 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <img src="https://images.chesscomfiles.com/uploads/v1/group/964646.1d8fa9f4.160x160o.c93b34db4721.jpg" className="w-12 h-12 rounded-xl" />
            <div>
              <h1 className="text-sm font-black text-white uppercase font-mono">Independence</h1>
              <div className="flex items-center gap-2">
                <span className="text-[9px] text-gray-400 font-bold font-mono uppercase tracking-widest">Console</span>
                {adm && <span className="text-[8px] font-black text-blue-400 bg-blue-400/10 px-1.5 py-0.5 rounded border border-blue-400/20">ADM</span>}
              </div>
            </div>
          </div>
          <button onClick={() => { setAns(null); setImg(null); setErr(false); setTp("text"); setIpt(""); toast("RESET"); }} className="p-1 px-2 border border-white/5 rounded-lg text-gray-400 hover:text-[#81b64c] transition-all group">
            <RotateCcw size={10} className="group-hover:rotate-[-90deg] transition-all" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5 custom-scrollbar">
          <div className="grid grid-cols-2 gap-3">
            <a href="https://www.chess.com/clubs/forum/view/luat-cau-lac-bo-11" target="_blank" className="bg-white/[0.03] border border-white/5 p-3 rounded-2xl hover:bg-[#81b64c]/10 transition-all group">
              <div className="flex items-center gap-2 text-[#81b64c] mb-1 font-mono uppercase text-[9px] font-bold">Rule</div>
              <div className="text-sm font-mono font-bold text-white uppercase tracking-widest">Luật CLB</div>
            </a>
            <div className="bg-white/[0.03] border border-white/5 p-3 rounded-2xl">
              <div className="flex items-center gap-2 text-blue-400 mb-1 font-mono uppercase text-[9px] font-bold">Mem</div>
              <div className="text-sm font-mono font-bold text-white">{cnt || "--"}</div>
            </div>
          </div>
          <div className="bg-white/[0.02] border border-white/5 p-4 rounded-2xl">
            <div className="flex justify-between items-end mb-3">
              <div>
                <div className="text-[10px] font-bold text-gray-500 uppercase font-mono flex items-center gap-2">
                  Growth
                  <button onClick={gets} disabled={busy} className={`${busy ? "animate-spin text-[#81b64c]" : ""}`}><RefreshCcw size={10} /></button>
                  <span className="text-[7px] text-gray-700 bg-white/5 px-1.5 py-0.5 rounded-full">1m</span>
                </div>
                <div className="text-lg font-black text-white font-mono">{cnt || "0"} <span className="text-gray-600 text-xs font-normal">/ 100</span></div>
              </div>
              <div className="text-[10px] font-bold text-[#81b64c] bg-[#81b64c]/10 px-2 py-0.5 rounded-full">{cnt ? Math.floor((cnt/100)*100) : 0}%</div>
            </div>
            <div className="h-2 bg-white/5 rounded-full overflow-hidden">
              <motion.div initial={{ width: 0 }} animate={{ width: `${Math.min((cnt || 0), 100)}%` }} className="h-full bg-gradient-to-r from-[#81b64c] to-blue-400" />
            </div>
          </div>
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-[9px] font-bold text-gray-600 uppercase font-mono"><Terminal size={12} className="text-[#81b64c]" /> Display</div>
            <div className="bg-black/60 rounded-2xl border border-white/5 p-5 min-h-[120px]">
              {loading ? (
                <div className="flex flex-col items-center justify-center h-20 gap-3">
                  <div className="text-[#81b64c] font-mono text-xl font-black">{prog}%</div>
                  <div className="w-24 h-1 bg-white/5 rounded-full overflow-hidden">
                    <motion.div initial={{ width: 0 }} animate={{ width: `${prog}%` }} className="h-full bg-[#81b64c]" />
                  </div>
                </div>
              ) : ans ? (
                <motion.div initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
                  {img && <img src={img} className="w-14 h-14 rounded-lg" />}
                  {tp === "chart" && hist.length > 0 && (
                    <div className="h-40 w-full mt-4">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={hist} margin={{ left: -20 }}>
                          <defs><linearGradient id="c" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#81b64c" stopOpacity={0.4}/><stop offset="95%" stopColor="#81b64c" stopOpacity={0}/></linearGradient></defs>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(255,255,255,0.05)" />
                          <XAxis dataKey="date" hide /> <YAxis hide domain={['auto', 'auto']} />
                          <Tooltip contentStyle={{ backgroundColor: '#0c0c0c', border: '1px solid rgba(255,255,255,0.1)', fontSize: '9px' }} itemStyle={{ color: '#81b64c' }} />
                          <Area type="monotone" dataKey="memberCount" stroke="#81b64c" strokeWidth={2} fillOpacity={1} fill="url(#c)" />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                  <div className={`whitespace-pre-line font-mono text-[11px] ${err ? "text-red-500" : "text-gray-200"}`}><TypingText text={ans} /></div>
                </motion.div>
              ) : <div className="flex flex-col items-center justify-center h-20 opacity-30"><Terminal size={32} /></div>}
            </div>
          </div>
        </div>
        <div className="p-5 bg-black/40 border-t border-white/5 relative">
          <AnimatePresence>
            {hints.length > 0 && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute bottom-full left-5 right-5 mb-3 bg-[#0c0c0c] border border-white/10 rounded-2xl overflow-hidden z-50 shadow-2xl">
                {hints.map((h, i) => (
                  <button key={h} type="button" onClick={() => { if (h.includes("<")) setIpt(h.split(" ")[0] + " "); else setIpt(h); setHints([]); }} className={`w-full text-left px-4 py-2 text-[10px] font-mono ${i === sel ? "bg-[#81b64c] text-black" : "text-gray-500"}`}>
                    λ {h}
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
          <form onSubmit={send} className="flex gap-3 bg-black/60 border border-white/10 rounded-2xl px-4 items-center focus-within:border-[#81b64c]">
            <span className="text-[#81b64c] font-black font-mono"> {">"} </span>
            <input 
              type="text" 
              autoFocus 
              placeholder="/help" 
              value={ipt} 
              onChange={(e) => {
                const isDel = e.target.value.length < ipt.length;
                if (isDel) beep(150, 0.05, 0.02); else beep(600, 0.03, 0.02);
                setIpt(e.target.value);
              }} 
              onKeyDown={onKey} 
              className="flex-1 bg-transparent py-4 text-xs font-mono outline-none text-white" 
              disabled={loading} 
            />
            {ipt.trim() && <button type="submit" disabled={loading} className="text-[#81b64c]"><Send size={16} /></button>}
          </form>
          <AnimatePresence>
            {msg && <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute left-5 right-5 -top-10 bg-[#81b64c] text-black text-[9px] font-black px-4 py-2 rounded-xl flex items-center justify-between shadow-xl">
              <div className="flex items-center gap-2"><Check size={14} />{msg}</div>
            </motion.div>}
          </AnimatePresence>
        </div>
      </div>
      <style>{`.custom-scrollbar::-webkit-scrollbar { width: 4px; } .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.05); border-radius: 10px; }`}</style>
    </div>
  );
}
