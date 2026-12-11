// handle/HakimReaction.js — التفاعلات (ريأكشن) على رسائل البوت المسجلة

const logger = require("../utils/logger");

module.exports = function createReactionHandler(api, h) {
    const { client, buildContext } = h;

    return async function handleReaction(event) {
        const entry = client.HakimReaction.find(r => String(r.messageID) === String(event.messageID));
        if (!entry) return false;

        const command = client.commands.get(String(entry.name).toLowerCase());
        if (!command || typeof command.HakimReaction !== "function") return false;

        try {
            await command.HakimReaction(buildContext(command, event, { HakimReaction: entry }));
        } catch (error) {
            logger.error(`خطأ في تفاعل الأمر ${entry.name}: ${error && error.message}`);
        }
        return true;
    };
};
