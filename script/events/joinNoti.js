
const moment = require("moment-timezone");

module.exports.config = {
  name: "joinNoti",
  version: "1.0.6",
  hasPermssion: 0,
  credits: "Mirai Team | تعديل: اوتو",
  description: "إشعار انضمام ومغادرة - حماية المطور والرد على الطرد والهروب",
  commandCategory: "الادمــــن",
  usages: "",
  cooldowns: 0,
  eventType: ["log:subscribe", "log:unsubscribe"]
};

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function getBotName() {
  const cfg = (global.Mirror && Mirror.client && Mirror.client.config) || {};
  return cfg.BOTNAME || "كاتي";
}

function isDeveloper(id) {
  const cfg = (global.Mirror && Mirror.client && Mirror.client.config) || {};
  return Array.isArray(cfg.ADMINBOT) && cfg.ADMINBOT.map(String).includes(String(id));
}

async function getUserName(api, id) {
  try {
    const user = await require("../../database/userData").get(id);
    if (user && user.name) return user.name;
  } catch (e) {}
  try {
    const info = await api.getUserInfo(id);
    if (info && info[id] && info[id].name) return info[id].name;
  } catch (e) {}
  return null;
}

function footer() {
  return `━━━━━━━━━━━━━━━━━━━━━\n    ✦  ${getBotName()}  ✦\n━━━━━━━━━━━━━━━━━━━━━`;
}

function progressText(percent) {
  const filled = Math.floor(percent / 20);
  const bar = "▰".repeat(filled) + "▱".repeat(5 - filled);
  return `جاري التشغيل... ⏳\n ${bar}  ${percent}%`;
}

async function showStartupProgress(api, threadID) {
  const finalMessage = "تم الإتصال بنجاح~[✅]";
  let sent;

  try {
    sent = await api.sendMessage(progressText(0), threadID);
  } catch (error) {
    console.error("[joinNoti] تعذر إرسال رسالة بدء التشغيل:", error.message || error);
    return;
  }

  if (!sent?.messageID || typeof api.editMessage !== "function") {
    console.error("[joinNoti] تعذر تعديل رسالة بدء التشغيل؛ لن تُرسل رسالة بديلة.");
    return;
  }

  for (const percent of [20, 40, 60, 80, 100]) {
    await wait(350);
    try {
      await api.editMessage(percent === 100 ? finalMessage : progressText(percent), sent.messageID);
    } catch (error) {
      console.error("[joinNoti] تعذر تحديث شريط التشغيل:", error.message || error);
      break;
    }
  }
}

module.exports.HakimEvent = async function ({ api, event }) {
  const { threadID, author, logMessageType, logMessageData } = event;
  const botID = api.getCurrentUserID();

  try {
    // ===== انضمام =====
    if (logMessageType === "log:subscribe") {
      if (logMessageData.addedParticipants.some((i) => i.userFbId == botID)) {
        if (!isDeveloper(author)) return;
        try { await api.changeNickname(`✦ ${getBotName()}`, threadID, botID); } catch (e) {}
        return showStartupProgress(api, threadID);
      }

      const threadInfo = await api.getThreadInfo(threadID);
      const nameArray = logMessageData.addedParticipants.map((i) => i.fullName);
      const mentions = logMessageData.addedParticipants.map((i) => ({ tag: i.fullName, id: i.userFbId }));
      const adderName = (await getUserName(api, author)) || "رابط الدعوة";
      const time = moment().tz("Africa/Khartoum").format("hh:mm A ◦ DD/MM/YYYY");

      const msg =
`╭─◦─◦─◦─◦─◦─◦─◦─◦─◦─╮
  🎉  أهـلاً وسـهـلاً
╰─◦─◦─◦─◦─◦─◦─◦─◦─◦─╯

  ◈ الـعـضـو    : ${nameArray.join(", ")}
  ◈ الـمـجـمـوعـة : ${threadInfo.threadName}
  ◈ أضـافـك    : ${adderName}
  ◈ تـرتـيـبـك  : #${threadInfo.participantIDs.length}
  ◈ وقـت الانـضـمـام : ${time}

${footer()}`;
      return api.sendMessage({ body: msg, mentions }, threadID);
    }

    // ===== مغادرة / طرد =====
    if (logMessageType === "log:unsubscribe") {
      const leftID = logMessageData.leftParticipantFbId;
      if (leftID == botID) return;

      if (author != leftID) {
        return api.sendMessage(
`╭─◦─◦─◦─◦─◦─◦─◦─◦─◦─╮
  🚫  إشـعـار طـرد
╰─◦─◦─◦─◦─◦─◦─◦─◦─◦─╯

  ◈ تـم طـرد عـضـو مـن الـمـجـمـوعـة 🔨

${footer()}`, threadID);
      }

      api.addUserToGroup(leftID, threadID, (err) => {
        if (err) {
          return api.sendMessage(
`╭─◦─◦─◦─◦─◦─◦─◦─◦─◦─╮
  🚪  إشـعـار مـغـادرة
╰─◦─◦─◦─◦─◦─◦─◦─◦─◦─╯

  ◈ حـاول الـمـغـادرة لـكـن تـعـذّر إعـادتـه ❌

${footer()}`, threadID);
        }
        return api.sendMessage(
`╭─◦─◦─◦─◦─◦─◦─◦─◦─◦─╮
  🔄  إشـعـار مـغـادرة
╰─◦─◦─◦─◦─◦─◦─◦─◦─◦─╯

  ◈ حـاول الـمـغـادرة.. لـن يـنـفـع 😏
  ◈ تـمـت إعـادتـه تـلـقـائـيـاً ✅

${footer()}`, threadID);
      });
    }
  } catch (e) {
    console.error("[joinNoti] خطأ:", e);
  }
};

module.exports.HakimRun = async function ({ api, event }) {
  api.sendMessage("هذا الحدث يعمل تلقائياً مع أحداث المجموعة.", event.threadID, event.messageID);
};
