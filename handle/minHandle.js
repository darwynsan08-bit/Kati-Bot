// handle/minHandle.js — معالج الرسائل والأحداث (نسخة مقروءة)
// يستقبل كل حدث من فيسبوك، ويوزعه على: الأوامر، الردود، التفاعلات، والأحداث.

const userData = require("../database/userData");
const logger = require("../utils/logger");

module.exports = function createHandler(api) {
    const client = global.Mirror.client;
    const config = client.config;
    const botID = String(api.getCurrentUserID());
    const adminBots = (config.ADMINBOT || []).map(String);
    const prefix = config.PREFIX || "";
    const cooldowns = new Map();
    const MAX_STORED = 300;

    const IGNORED_TYPES = new Set(["presence", "typ", "read_receipt", "read", "ready"]);

    // ---------- أدوات مساعدة ----------
    function makeGetText(command) {
        const langs = command.languages || {};
        return (key, ...vals) => {
            const dict = langs[config.language] || langs.ar || langs.en || Object.values(langs)[0] || {};
            let text = dict[key] !== undefined ? dict[key] : key;
            vals.forEach((v, i) => { text = String(text).replace(new RegExp("%" + (i + 1), "g"), v); });
            return text;
        };
    }

    function buildContext(command, event, extra = {}) {
        return {
            api,
            event,
            config,
            userData,
            Mirror: global.Mirror,
            getText: makeGetText(command),
            ...extra
        };
    }

    function trimStore(list) {
        if (list.length > MAX_STORED) list.splice(0, list.length - MAX_STORED);
    }

    async function ensureUser(senderID) {
        let user = await userData.get(senderID);
        if (user) return user;
        let name = "مستخدم";
        try {
            const info = await api.getUserInfo(senderID);
            if (info && info[senderID] && info[senderID].name) name = info[senderID].name;
        } catch (e) {}
        try {
            await userData.create(senderID, name);
        } catch (e) { /* قد يكون أُنشئ في نفس اللحظة */ }
        user = await userData.get(senderID);
        return user || { id: String(senderID), name, isRegistered: 0 };
    }

    async function isGroupAdmin(threadID, senderID) {
        try {
            const info = await api.getThreadInfo(threadID);
            return (info.adminIDs || []).some(a => String(a.id || a) === String(senderID));
        } catch (e) {
            return false;
        }
    }

    function findCommand(body) {
        let text = body.trim();
        if (prefix) {
            if (!text.startsWith(prefix)) return null;
            text = text.slice(prefix.length).trim();
        }
        if (!text) return null;
        const parts = text.split(/\s+/);
        const name = parts.shift().toLowerCase();
        const command = client.commands.get(name);
        return command ? { command, args: parts, name } : null;
    }

    function reply(event, text) {
        return api.sendMessage(text, event.threadID, event.messageID);
    }

    // ---------- الأوامر ----------
    async function handleCommand(event) {
        const found = findCommand(event.body || "");
        if (!found || typeof found.command.HakimRun !== "function") return false;

        const { command, args, name } = found;
        const cfg = command.config || {};
        const { senderID, threadID } = event;
        const isAdminBot = adminBots.includes(String(senderID));

        // الحظر
        if (!isAdminBot) {
            try {
                if (await userData.isGroupBanned(threadID)) return true;
                const access = await userData.isUserBanned(senderID, threadID, false);
                if (access && access.allowed === false) {
                    reply(event, access.reason || "✘ أنت محظور من استخدام البوت");
                    return true;
                }
            } catch (e) {
                logger.error("فحص الحظر: " + e.message);
            }
        }

        // الصلاحيات: 0 للجميع، 1 لمشرفي المجموعة، 2 للمطور فقط
        const clearance = Number(cfg.clearance) || 0;
        if (clearance >= 2 && !isAdminBot) {
            reply(event, "✘ هذا الأمر للمطور فقط");
            return true;
        }
        if (clearance === 1 && !isAdminBot && !(await isGroupAdmin(threadID, senderID))) {
            reply(event, "✘ هذا الأمر لمشرفي المجموعة فقط");
            return true;
        }

        // الانتظار بين الاستخدامات
        const delay = Number(cfg.delay) || 0;
        if (delay > 0 && !isAdminBot) {
            const key = name + ":" + senderID;
            const last = cooldowns.get(key) || 0;
            const left = Math.ceil((last + delay * 1000 - Date.now()) / 1000);
            if (left > 0) {
                reply(event, `⏳ انتظر ${left} ثانية قبل استخدام الأمر مرة ثانية`);
                return true;
            }
            cooldowns.set(key, Date.now());
        }

        const user = await ensureUser(senderID);

        try {
            await command.HakimRun(buildContext(command, event, { args, user }));
        } catch (error) {
            logger.error(`خطأ في الأمر ${name}: ${error && error.stack ? error.stack.split("\n").slice(0, 3).join(" | ") : error}`);
            reply(event, "✘ حصل خطأ أثناء تنفيذ الأمر").catch(() => {});
        }
        return true;
    }

    // ---------- الردود (رد على رسالة البوت) ----------
    async function handleReply(event) {
        if (event.type !== "message_reply" || !event.messageReply) return false;
        const entry = client.HakimReply.find(r => String(r.messageID) === String(event.messageReply.messageID));
        if (!entry) return false;

        const command = client.commands.get(String(entry.name).toLowerCase());
        if (!command || typeof command.HakimReply !== "function") return false;

        try {
            const user = await ensureUser(event.senderID);
            await command.HakimReply(buildContext(command, event, { HakimReply: entry, user }));
        } catch (error) {
            logger.error(`خطأ في رد الأمر ${entry.name}: ${error && error.message}`);
        }
        return true;
    }

    // ---------- التفاعلات (ريأكشن) ----------
    async function handleReaction(event) {
        const entry = client.HakimReaction.find(r => String(r.messageID) === String(event.messageID));
        if (!entry) return;

        const command = client.commands.get(String(entry.name).toLowerCase());
        if (!command || typeof command.HakimReaction !== "function") return;

        try {
            await command.HakimReaction(buildContext(command, event, { HakimReaction: entry }));
        } catch (error) {
            logger.error(`خطأ في تفاعل الأمر ${entry.name}: ${error && error.message}`);
        }
    }

    // ---------- الأحداث (دخول/خروج/حماية...) ----------
    function runEventHandlers(event) {
        const handlers = [...client.commands.values(), ...client.events.values()];
        for (const mod of handlers) {
            if (typeof mod.HakimEvent !== "function") continue;
            Promise.resolve()
                .then(() => mod.HakimEvent(buildContext(mod, event)))
                .catch(error => logger.error(`خطأ في حدث ${(mod.config && (mod.config.title || mod.config.name)) || "?"}: ${error && error.message}`));
        }
    }

    // ---------- نقطة الدخول ----------
    return async function handle(event) {
        if (!event || IGNORED_TYPES.has(event.type)) return;

        // الأحداث تشتغل بالتوازي ولا تؤخر الرد على الأوامر
        runEventHandlers(event);

        if (event.type === "message_reaction") {
            return handleReaction(event);
        }

        if (event.type === "message" || event.type === "message_reply") {
            if (String(event.senderID) === botID) return;

            // رد على رسالة مسجلة؟
            if (await handleReply(event)) return;

            await handleCommand(event);
            trimStore(client.HakimReply);
            trimStore(client.HakimReaction);
        }
    };
};
