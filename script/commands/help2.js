const BOT_NAME = "كاتي";
const DEVELOPER_NAME = "سايو كن";

module.exports.config = {
    title: "اوامر",
    release: "3.0.0",
    clearance: 0,
    author: DEVELOPER_NAME,
    summary: "عرض قائمة الأوامر الموجودة فعلياً أو تفاصيل أمر معين",
    section: "النظام",
    syntax: "اوامر [اسم الأمر]",
    delay: 2
};

function getCommands() {
    const map = Mirror.client?.commands;
    const unique = new Map();
    if (!map) return unique;
    for (const cmd of map.values()) {
        const title = cmd?.config?.title;
        if (title && !unique.has(title)) unique.set(title, cmd);
    }
    return unique;
}

module.exports.HakimRun = async function({ api, event, args = [] }) {
    const commands = getCommands();
    const name = args.join(" ").trim().toLowerCase();

    if (name) {
        const command = [...commands.values()].find(cmd => {
            const c = cmd.config || {};
            return c.title?.toLowerCase() === name ||
                (Array.isArray(c.aliases) && c.aliases.some(a => String(a).toLowerCase() === name));
        });
        if (!command) return api.sendMessage(`❌ الأمر "${name}" غير موجود في البوت.`, event.threadID, event.messageID);
        const c = command.config;
        const permission = {0:"عضو",1:"مشرف المجموعة",2:"مطور البوت"};
        const details = `╮────━ 〘 تـفـاصـيـل الأمـر 〙 ━────►
┃ الاسم : ${c.title}
┃ الصلاحية : ${permission[c.clearance] || "غير محددة"}
┃ القسم : ${c.section || "عام"}
┃ الوصف : ${c.summary || "لا يوجد وصف"}
┃ الاستخدام : ${c.syntax || c.title}
┃ الانتظار : ${c.delay || 2} ثانية
╯────────────────────►`;
        return api.sendMessage(details, event.threadID, event.messageID);
    }

    const groups = new Map();
    for (const [title, cmd] of commands) {
        const section = cmd.config.section || "أوامر أخرى";
        if (!groups.has(section)) groups.set(section, []);
        groups.get(section).push(title);
    }

    let msg = `╮───━ 〘 قـائـمـة الـاوامـر 〙 ━──►
      أهلاً بك 👋
┃╻👤╹↵ الـمـسـتـخـدم
⇦ ❮${event.senderID || "عضو"}❯
╮────━ 〘 الاوامـر 〙 ━────►
`;
    for (const [section, names] of groups) {
        msg += `┃\n┃ 📌 ❰ ${section} ❱\n`;
        for (let i = 0; i < names.length; i += 4) {
            msg += `┃   ${names.slice(i, i + 4).join("  ")}\n`;
        }
    }
    msg += `┃\n┃ 📦 عدد الأوامر الفعلية: ${commands.size}
┃ 🤖 البوت: ${BOT_NAME}
┃ 👑 المطور: ${DEVELOPER_NAME}
╯───────━─━────━───►
💡 اوامر [أمر] ← تفاصيل أي أمر`;
    return api.sendMessage(msg, event.threadID, event.messageID);
};
