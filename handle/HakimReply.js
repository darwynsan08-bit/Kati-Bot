// handle/HakimReply.js — الرد على رسائل البوت (لما أحد يعمل "رد" على رسالة مسجلة)

const logger = require("../utils/logger");

module.exports = function createReplyHandler(api, h) {
    const { client, buildContext, ensureUser } = h;

    return async function handleReply(event) {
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
    };
};
