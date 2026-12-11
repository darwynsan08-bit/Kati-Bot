// index.js — نقطة تشغيل البوت (نسخة مقروءة)
const fs = require("fs-extra");
const path = require("path");
const express = require("express");

const logger = require("./utils/logger");
const config = require("./config.json");

process.on("unhandledRejection", (reason) => {
    logger.error("unhandledRejection: " + ((reason && reason.message) || reason));
});
process.on("uncaughtException", (error) => {
    logger.error("uncaughtException: " + ((error && error.stack) || error));
});

// ---------- الحالة العامة (الأوامر تعتمد عليها) ----------
global.Mirror = {
    client: {
        config,
        commands: new Map(),
        events: new Map(),
        HakimReply: [],
        HakimReaction: [],
        activeGames: new Map(),
        activeRaids: new Map(),
        startTime: Date.now()
    }
};
const client = global.Mirror.client;

// ---------- سيرفر صغير (Render يحتاج منفذ مفتوح) ----------
const app = express();
app.get("/", (req, res) => res.send(`${config.BOTNAME || "Bot"} is running ✔`));
app.get("/health", (req, res) => res.json({ ok: true, uptime: Math.floor((Date.now() - client.startTime) / 1000) }));
app.listen(process.env.PORT || 3000, () => {
    logger.info(`السيرفر شغال على المنفذ ${process.env.PORT || 3000}`);
});

// ---------- تحميل الأوامر والأحداث ----------
function loadScripts(dir, kind) {
    if (!fs.existsSync(dir)) return;
    for (const file of fs.readdirSync(dir).filter(f => f.endsWith(".js"))) {
        try {
            const mod = require(path.join(dir, file));
            const cfg = mod.config || {};
            const key = String(cfg.title || cfg.name || path.basename(file, ".js")).toLowerCase();

            if (kind === "cmd") {
                if (typeof mod.HakimRun !== "function" && typeof mod.HakimEvent !== "function") {
                    logger.error(`${file}: لا يحتوي HakimRun ولا HakimEvent`);
                    continue;
                }
                client.commands.set(key, mod);
                logger.loader(`✔ تم تحميل الأمر: ${cfg.title || key}`, "cmd");
            } else {
                client.events.set(key, mod);
                logger.loader(`✔ تم تحميل الحدث: ${file}`, "event");
            }
        } catch (error) {
            logger.error(`فشل تحميل ${file}: ${error.message}`);
        }
    }
}

loadScripts(path.join(__dirname, "script", "commands"), "cmd");
loadScripts(path.join(__dirname, "script", "events"), "event");

// ---------- تسجيل الدخول والاستماع ----------
const login = require("./utils/fca");
const createHandler = require("./handle/minHandle");
const RETRY_MS = 60000;

function startBot() {
    let appState;
    try {
        appState = JSON.parse(fs.readFileSync(path.join(__dirname, "appstate.json"), "utf8"));
    } catch (error) {
        logger.error("appstate.json مفقود أو غير صالح: " + error.message);
        return setTimeout(startBot, RETRY_MS);
    }

    login({ appState }, config.fcaOptions || {}, (err, api) => {
        if (err) {
            logger.error("فشل تسجيل الدخول: " + (err.error || err.message || JSON.stringify(err)));
            return setTimeout(startBot, RETRY_MS);
        }

        global.Mirror.api = api;
        const handle = createHandler(api);

        logger.success(`بوت [ ${config.BOTNAME || "Bot"} ] متصل الان بنجاح ✨`);
        logger.info(`الأوامر: ${client.commands.size} | الأحداث: ${client.events.size}`);

        api.listenMqtt((error, event) => {
            if (error) {
                return logger.error("listenMqtt: " + (error.error || error.message || JSON.stringify(error)));
            }
            handle(event).catch(e => logger.error("المعالج: " + ((e && e.message) || e)));
        });
    });
}

startBot();
