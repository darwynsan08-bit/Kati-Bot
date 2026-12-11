// handle/HakimCommand.js — تشغيل الأوامر (الحظر، الصلاحيات، الانتظار، التنفيذ)

const userData = require("../database/userData");
const logger = require("../utils/logger");

module.exports = function createCommandHandler(api, h) {
    const { client, config, adminBots, buildContext, ensureUser, isGroupAdmin, reply } = h;
    const prefix = config.PREFIX || "";
    const cooldowns = new Map();

    // يحدد الأمر من نص الرسالة (أول كلمة بعد البادئة)
    function findCommand(body) {
        let text = String(body || "").trim();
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

    return async function handleCommand(event) {
        const found = findCommand(event.body);
        if (!found || typeof found.command.HakimRun !== "function") return false;

        const { command, args, name } = found;
        const cfg = command.config || {};
        const { senderID, threadID } = event;
        const isAdminBot = adminBots.includes(String(senderID));

        // 1) الحظر (للأوامر فقط، فالرسائل العادية ما تلمس قاعدة البيانات)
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

        // 2) الصلاحيات: 0 للجميع، 1 لمشرفي المجموعة، 2 للمطور فقط
        const clearance = Number(cfg.clearance) || 0;
        if (clearance >= 2 && !isAdminBot) {
            reply(event, "✘ هذا الأمر للمطور فقط");
            return true;
        }
        if (clearance === 1 && !isAdminBot && !(await isGroupAdmin(threadID, senderID))) {
            reply(event, "✘ هذا الأمر لمشرفي المجموعة فقط");
            return true;
        }

        // 3) الانتظار بين الاستخدامات (delay بالثواني)
        const delay = Number(cfg.delay) || 0;
        if (delay > 0 && !isAdminBot) {
            const key = name + ":" + senderID;
            const left = Math.ceil(((cooldowns.get(key) || 0) + delay * 1000 - Date.now()) / 1000);
            if (left > 0) {
                reply(event, `⏳ انتظر ${left} ثانية قبل استخدام الأمر مرة ثانية`);
                return true;
            }
            cooldowns.set(key, Date.now());
        }

        // 4) التنفيذ
        const user = await ensureUser(senderID);
        try {
            await command.HakimRun(buildContext(command, event, { args, user }));
        } catch (error) {
            logger.error(`خطأ في الأمر ${name}: ${error && error.stack ? error.stack.split("\n").slice(0, 3).join(" | ") : error}`);
            reply(event, "✘ حصل خطأ أثناء تنفيذ الأمر").catch(() => {});
        }
        return true;
    };
};
