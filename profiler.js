// profiler.js — يقيس وين يضيع الوقت ويكتبه في لوق Render
// يتشغل تلقائياً من start.js. لو تبي توقفه: ضع في Render > Environment المتغير NO_PROFILER=1
if (process.env.NO_PROFILER) return;

const http = require("http");
const https = require("https");

const SLOW_MS = 1500;   // أي طلب خارجي أبطأ من هذا يُسجّل
const LAG_MS = 400;     // أي توقف في المعالج أكبر من هذا يُسجّل

function describe(args) {
    try {
        const a = args[0];
        if (typeof a === "string") { const u = new URL(a); return u.host + u.pathname.slice(0, 50); }
        if (a instanceof URL) return a.host + a.pathname.slice(0, 50);
        if (a && typeof a === "object") {
            return (a.hostname || a.host || "?") + String(a.path || "").split("?")[0].slice(0, 50);
        }
    } catch (e) {}
    return "?";
}

function wrap(mod, name) {
    const orig = mod[name];
    mod[name] = function (...args) {
        const t0 = Date.now();
        const req = orig.apply(this, args);
        try {
            let upgraded = false;
            req.once("upgrade", () => { upgraded = true; }); // اتصال MQTT/WebSocket طويل، نتجاهله
            req.once("close", () => {
                const ms = Date.now() - t0;
                if (!upgraded && ms > SLOW_MS) {
                    console.log(`[⏱ طلب بطيء] ${ms}ms ← ${describe(args)}`);
                }
            });
        } catch (e) {}
        return req;
    };
}

for (const m of [http, https]) {
    wrap(m, "request");
    wrap(m, "get");
}

// توقف المعالج (CPU ضعيف أو كود ثقيل يحجز كل شي)
let last = Date.now();
setInterval(() => {
    const now = Date.now();
    const lag = now - last - 1000;
    last = now;
    if (lag > LAG_MS) console.log(`[⏱ توقف] المعالج كان مشغول ${lag}ms`);
}, 1000).unref();
