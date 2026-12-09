const axios = require('axios');
const fs = require('fs-extra');
const path = require('path');

module.exports.config = {
    name: "احداث",
    version: "2.2.0",
    hasPermssion: 1,
    credits: "سايو كن",
    description: "ترحيب الأعضاء وإشعارات أحداث المجموعة",
    commandCategory: "النظام",
    usages: "تلقائي",
    cooldowns: 2
};

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
async function getThreadInfoSafe(api, threadID) {
    return new Promise(resolve => {
        const timer = setTimeout(() => resolve(null), 4000);
        try {
            Promise.resolve(api.getThreadInfo(threadID)).then(
                value => { clearTimeout(timer); resolve(value); },
                () => { clearTimeout(timer); resolve(null); }
            );
        } catch (_) {
            clearTimeout(timer);
            resolve(null);
        }
    });
}
const progressText = percent => {
    const filled = Math.floor(percent / 20);
    return `جاري التشغيل... ⏳\n${"▰".repeat(filled)}${"▱".repeat(5-filled)} ${percent}%`;
};

function sendMessage(api, payload, threadID) {
    return new Promise((resolve, reject) => {
        let done = false;
        const finish = (err, info) => {
            if (done) return;
            done = true;
            if (err) reject(err); else resolve(info);
        };
        try {
            const result = api.sendMessage(payload, threadID, finish);
            if (result && typeof result.then === "function") result.then(info => finish(null, info), finish);
        } catch (err) { finish(err); }
    });
}

async function showStartupProgress(api, threadID) {
    let sent;
    try {
        sent = await sendMessage(api, progressText(0), threadID);
        if (!sent?.messageID || typeof api.editMessage !== "function") {
            return api.sendMessage("تم الإتصال بنجاح~[✅]", threadID);
        }
        for (const percent of [20, 40, 60, 80, 100]) {
            await wait(250);
            await api.editMessage(percent === 100 ? "تم الإتصال بنجاح~[✅]" : progressText(percent), sent.messageID);
        }
    } catch (err) {
        console.error("[كاتي] تعذر عرض تقدم التشغيل:", err.message || err);
    }
}

module.exports.HakimEvent = async function({ api, event }) {
    const { logMessageType, logMessageData = {}, author, threadID } = event;
    const botID = api.getCurrentUserID();

    try {
        if (logMessageType === "log:subscribe") {
            const added = logMessageData.addedParticipants || [];
            if (added.some(p => String(p.userFbId) === String(botID))) {
                try { await api.changeNickname("✦ كاتي", threadID, botID); }
                catch (err) { console.error("[كاتي] تعذر تغيير الاسم:", err.message || err); }
                return showStartupProgress(api, threadID);
            }
            if (String(author) === String(botID)) return;

            const threadInfo = await getThreadInfoSafe(api, threadID);
            const names = added.map(p => p.fullName || "عضو جديد");
            const mentions = added.map(p => ({ tag: p.fullName || "عضو جديد", id: p.userFbId }));
            const text = `╭─◦─◦─◦─◦─◦─◦─◦─◦─◦─╮
  🎉  أهـلاً وسـهـلاً
╰─◦─◦─◦─◦─◦─◦─◦─◦─◦─╯

  ◈ الـعـضـو: ${names.join("، ")}
  ◈ الـمـجـمـوعـة: ${threadInfo?.threadName || "المجموعة"}
  ◈ تـرتـيـبـك: #${threadInfo?.participantIDs?.length || "—"}

━━━━━━━━━━━━━━━━━━━━━
       ✦ كاتي ✦
━━━━━━━━━━━━━━━━━━━━━`;
            return api.sendMessage({ body: text, mentions }, threadID);
        }

        if (String(author) === String(botID)) return;

        if (logMessageType === "log:unsubscribe") {
            const leftID = logMessageData.leftParticipantFbId;
            if (!leftID || String(leftID) === String(botID)) return;
            let userName = "أحد الأعضاء";
            try {
                const info = await api.getUserInfo(leftID);
                userName = info?.[leftID]?.name || userName;
            } catch (_) {}
            return api.sendMessage(`╭────━ 〘 إشـعـار مـغـادرة 〙 ━────╮
┃ 🚪 غادر ${userName} المجموعة.
╰──────────── ✦ كاتي ✦ ────────────╯`, threadID);
        }

        if (logMessageType === "log:thread-admins") {
            const targetID = logMessageData.TARGET_ID;
            let userName = "عضو";
            try {
                const info = await api.getUserInfo(targetID);
                userName = info?.[targetID]?.name || userName;
            } catch (_) {}
            const message = logMessageData.ADMIN_EVENT === "add_admin"
                ? `╭────━ 〘 تـرقـيـة إشـراف 〙 ━────╮\n┃ 👑 تمت ترقية ${userName} إلى مشرف.\n╰──────────── ✦ كاتي ✦ ────────────╯`
                : logMessageData.ADMIN_EVENT === "remove_admin"
                    ? `╭────━ 〘 إزالـة إشـراف 〙 ━────╮\n┃ ⚙️ تمت إزالة ${userName} من الإشراف.\n╰──────────── ✦ كاتي ✦ ────────────╯`
                    : null;
            if (message) return api.sendMessage(message, threadID);
        }
    } catch (error) {
        console.error("[كاتي] خطأ في معالجة الحدث:", error.message || error);
    }
};

module.exports.HakimRun = async function({ api, event }) {
    return api.sendMessage("هذا الحدث يعمل تلقائيًا مع أحداث المجموعة.", event.threadID, event.messageID);
};
