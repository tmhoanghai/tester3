import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";

dotenv.config();

const mDb = {
  reports: new Map<string, any>(),
  stats: new Map<string, any>(),
};

async function logSt(val: number) {
  const date = new Date().toISOString().split('T')[0];
  const payload = { date, memberCount: val, ts: Date.now() };
  mDb.stats.set(date, payload);
}

const sess: Record<string, string> = {};

async function clb() {
  const slug = "independence-group";
  const h = { "User-Agent": "IndependenceGroupTerminal/1.5 (contact: tmhoanghai4@gmail.com; Chess.com API implementation)" };
  
  const base = { 
    info: { name: "Independence Group", members_count: 0, icon: null, created: 0, average_daily_rating: 0 }, 
    members: { weekly: [], monthly: [], all_time: [], admin: [] }, 
    matches: { finished: [], in_progress: [], registered: [] } 
  };

  try {
    const ir = await fetch(`https://api.chess.com/pub/club/${slug}`, { headers: h });
    if (ir.ok) base.info = await ir.json();
    
    try {
      const [mr, mtr] = await Promise.all([
        fetch(`https://api.chess.com/pub/club/${slug}/members`, { headers: h }).then(r => r.ok ? r.json() : null).catch(() => null),
        fetch(`https://api.chess.com/pub/club/${slug}/matches`, { headers: h }).then(r => r.ok ? r.json() : null).catch(() => null)
      ]);
      if (mr) base.members = mr;
      if (mtr) base.matches = mtr;
    } catch {}

    return base;
  } catch { return base; }
}

async function getP(u: string) {
  const h = { "User-Agent": "IndependenceGroupTerminal/1.5 (contact: tmhoanghai4@gmail.com)" };
  try {
    const r = await fetch(`https://api.chess.com/pub/player/${u}`, { headers: h });
    return r.ok ? await r.json() : null;
  } catch { return null; }
}

async function isIn(u: string, sl: string) {
  const h = { "User-Agent": "IndependenceGroupTerminal/1.5 (contact: tmhoanghai4@gmail.com)" };
  try {
    const r = await fetch(`https://api.chess.com/pub/player/${u}/clubs`, { headers: h });
    if (!r.ok) return false;
    const d = await r.json();
    return (d.clubs || []).some((c: any) => c.url.split("/").pop().toLowerCase() === sl.toLowerCase());
  } catch { return false; }
}

export async function createApp() {
  const app = express();
  app.use(express.json());

  // API Routes
  app.get("/api/health", (req, res) => res.json({ status: "ok", time: new Date().toISOString() }));

  app.get("/api/stats", async (req, res) => {
    try {
      const data = await clb();
      const val = data ? (data.members?.all_time?.length || data.info.members_count || 0) : 0;
      
      let hist = Array.from(mDb.stats.values()).sort((a, b) => a.date.localeCompare(b.date)).slice(-30);
      const today = new Date().toISOString().split("T")[0];

      if (hist.length > 0) {
        const lp = hist[hist.length - 1];
        if (lp.date === today && val > 0) lp.memberCount = val;
        else if (val > 0) { hist.push({ date: today, memberCount: val }); if (hist.length > 30) hist.shift(); }
      } else if (val > 0) {
        const mock = [];
        const baseNum = Math.max(0, val - 10);
        for (let i = 29; i >= 0; i--) {
          const d = new Date(); d.setDate(d.getDate() - i);
          mock.push({ date: d.toISOString().split('T')[0], memberCount: i === 0 ? val : baseNum + Math.floor((30 - i) / 3) });
        }
        return res.json({ current: val, history: mock });
      }
      res.json({ current: val, history: hist });
    } catch { res.status(500).json({ error: "Fail" }); }
  });

  app.post("/api/command", async (req, res) => {
    try {
      const { command, sessionId: sid } = req.body;
      const c = command?.trim() || "";
      const lc = c.toLowerCase();
      const adm = sid ? sess[sid] : null;

      if (lc.startsWith("/login ")) {
        const p = c.split(" ");
        if (p[2] === "toilamotsigma123") {
          const nsid = Math.random().toString(36).substring(7);
          sess[nsid] = p[1];
          return res.json({ text: `CHÀO ADMIN ${p[1].toUpperCase()}!`, sessionId: nsid });
        }
        return res.json({ text: "Sai pass." });
      }

      if (lc === "/logout") { if (sid) delete sess[sid]; return res.json({ text: "Out.", sessionId: null }); }

      if (lc.startsWith("/show status ")) {
        const u = c.split(" ").slice(2).join(" ").trim().toLowerCase();
        if (!u) return res.json({ text: "User?" });
        const d = await getP(u);
        if (!d) return res.json({ text: "N/A" });
        const ban = d.status.includes("closed");
        return res.json({ text: `NGƯỜI CHƠI: ${d.username.toUpperCase()}\n- Ban: ${ban ? "❌" : "✅"}\n- Link: https://www.chess.com/member/${d.username}`, image: d.avatar || null });
      }

      if (lc.startsWith("/show check ")) {
        const u = c.split(" ").slice(2).join(" ").trim().toLowerCase();
        if (!u) return res.json({ text: "User?" });
        const [inC, pd] = await Promise.all([isIn(u, "independence-group"), getP(u)]);
        const report = mDb.reports.get(u);
        let w = report ? `\n\n⚠️ CẢNH BÁO: ${report.type.toUpperCase()} - ${report.reason}` : "";
        return res.json({ text: (inC ? `✅ "${u.toUpperCase()}" OK.` : `❌ Không thấy "${u}".`) + w, image: pd?.avatar || null });
      }

      if (lc === "/show profile") {
        const data = await clb();
        const { info } = data;
        return res.json({ text: `PRO: ${info.name}\n- Rate: ${info.average_daily_rating}\n- Create: ${new Date(info.created * 1000).toLocaleDateString()}`, image: info.icon || null });
      }

      if (lc.startsWith("/show report ban ") || lc.startsWith("/show report mute ")) {
        if (!adm) return res.json({ text: "Admin?" });
        const p = c.split(" "), t = lc.includes(" ban ") ? "ban" : "mute", u = p[3]?.toLowerCase(), r = p.slice(4).join(" ") || "N/A";
        if (!u) return res.json({ text: "User?" });
        mDb.reports.set(u, { username: u, type: t, reason: r, admin: adm, ts: Date.now() });
        return res.json({ text: `✅ Đã ghi ${t.toUpperCase()} cho "${u.toUpperCase()}".` });
      }

      if (lc.startsWith("/show unreport ")) {
        if (!adm) return res.json({ text: "Admin?" });
        const u = c.split(" ")[2]?.toLowerCase();
        if (!u) return res.json({ text: "User?" });
        mDb.reports.delete(u);
        return res.json({ text: `✅ Đã gỡ "${u.toUpperCase()}".` });
      }

      if (lc === "/show staff") {
        const data = await clb();
        const ads = (data.members.admin || []).map((m: any) => m.username);
        const ps = await Promise.all(ads.map((n: string) => getP(n)));
        const list = ads.map((n: string, i: number) => {
          const p = ps[i];
          const isO = p && (Math.floor(Date.now() / 1000) - p.last_online < 300);
          return `${isO ? "🟢" : "⚪"} ${n}`;
        });
        return res.json({ text: `ADMINS:\n` + list.join("\n") });
      }

      if (lc === "/show members") {
        const data = await clb();
        const { info, members } = data;
        const v = members.all_time?.length || info.members_count || 0;
        logSt(v).catch(() => {});
        return res.json({ text: `MEM: ${v}\n- Week: ${members.weekly?.length || 0}\n- Month: ${members.monthly?.length || 0}` });
      }

      if (lc === "/chart members") return res.json({ text: "Tải chart...", type: "chart" });

      if (lc === "/show matches") {
        const data = await clb();
        const { matches } = data;
        return res.json({ text: `TRẬN: Live ${matches.in_progress?.length || 0} | Chờ ${matches.registered?.length || 0} | Xong ${matches.finished?.length || 0}` });
      }

      if (lc === "/help") return res.json({ text: "LỆNH: /show [profile|staff|members|matches|check|status], /chart members, /login, /logout, /help" });

      res.json({ text: `Lệnh "${c}" lỗi.` });
    } catch (e: any) { res.status(500).json({ text: `LỖI: ${e.message}` }); }
  });

  // Vite or Static handling
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({ server: { middlewareMode: true }, appType: "spa" });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    // Important: we only serve index.html if it's not an API call
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) return next();
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  return app;
}
