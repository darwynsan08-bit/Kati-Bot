const DEVELOPER_LINK = "https://www.facebook.com/profile.php?id=61582197102454";

module.exports.config = {
    title: "المطور",
    release: "1.0.0",
    clearance: 0,
    author: "سايو كن",
    summary: "عرض معلومات المطور والبوت",
    section: "النظام",
    syntax: "المطور",
    delay: 5
};

module.exports.HakimRun = async function({ api, event }) {
    const uptime = Math.floor(process.uptime());
    const d = Math.floor(uptime / 86400);
    const h = Math.floor((uptime % 86400) / 3600);
    const m = Math.floor((uptime % 3600) / 60);
    const s = uptime % 60;
    const uptimeStr = d > 0 ? `${d}d ${h}h ${m}m ${s}s` : `${h}h ${m}m ${s}s`;
    let groupCount = "غير متاح";
    try {
        const threads = await api.getThreadList(100, null, ["INBOX"]);
        groupCount = threads.filter(t => t.isGroup).length;
    } catch (e) {
        console.error("[المطور] تعذر جلب عدد المجموعات:", e.message || e);
    }
    const commands = Mirror.client?.commands;
    const commandCount = commands?.size || 0;
    const message = `╔══════════════════════════╗
║   👑  س ا ي و  👑   ║
╚══════════════════════════╝

🌟 الاسم     : سايو
🤖 البوت     : كاتي
🛠️ الدور     : مطوّر ومبرمج
🌍 اللغة     : JavaScript / Node.js

━━━━━━━━━━━━━━━━━━━━━━━━━━
📊 إحصائيات البوت:
  ┌ 📦 الأوامر    ➤ ${commandCount}
  ├ 👥 المجموعات  ➤ ${groupCount}
  └ ⏱️ وقت التشغيل ➤ ${uptimeStr}

━━━━━━━━━━━━━━━━━━━━━━━━━━
🔗 تواصل مع المطور:
📘 فيسبوك:
${DEVELOPER_LINK}

💡 "أُطوّر بشغف لأجعل تجربتكم أفضل"
╚══════ كاتي بوت ══════╝`;
    return api.sendMessage(message, event.threadID, event.messageID);
};
