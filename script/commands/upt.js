const os = require("os");
const moment = require("moment-timezone");
const deco = require("../../utils/decorations");

function dots(value) {
    const filled = Math.max(0, Math.min(10, Math.round(value / 10)));
    return "●".repeat(filled) + "○".repeat(10 - filled);
}

module.exports = {
    config: {
        title: "ابتايم",
        release: "1.6.3",
        clearance: 0,
        author: "سايو كن",
        summary: "عرض معلومات السيرفر ووقت تشغيل البوت",
        section: "النظام",
        syntax: "ابتايم",
        delay: 5
    },

    HakimRun: async function ({ api, event }) {
        try {
            const uptime = process.uptime();
            const days = Math.floor(uptime / 86400);
            const hours = Math.floor((uptime % 86400) / 3600);
            const minutes = Math.floor((uptime % 3600) / 60);
            const seconds = Math.floor(uptime % 60);

            const totalMem = os.totalmem();
            const freeMem = os.freemem();
            const usedMem = Math.max(0, totalMem - freeMem);
            const memPercent = totalMem ? Math.round(usedMem / totalMem * 100) : 0;

            const cpuCount = Math.max(1, os.cpus().length);
            const cpu = process.cpuUsage();
            const cpuPercent = Math.max(0, Math.min(100, Math.round(
                ((cpu.user + cpu.system) / (Math.max(uptime, 1) * 1000000) / cpuCount) * 100
            )));

            const heapMB = (process.memoryUsage().heapUsed / 1048576).toFixed(2);
            const usedMB = (usedMem / 1048576).toFixed(0);
            const totalMB = (totalMem / 1048576).toFixed(0);
            const commands = global.client && global.client.commands ? global.client.commands.size : 0;
            const groups = global.data && global.data.allThreadID ? global.data.allThreadID.length : 0;
            const users = global.data && global.data.allUserID ? global.data.allUserID.length : 0;

            let diskText = "غير متاح";
            try {
                const stat = require("fs").statfsSync("/");
                const diskTotal = stat.blocks * stat.bsize;
                const diskFree = stat.bavail * stat.bsize;
                const diskUsed = diskTotal - diskFree;
                diskText = `${(diskUsed / 1073741824).toFixed(1)} / ${(diskTotal / 1073741824).toFixed(1)} GB (${diskTotal ? Math.round(diskUsed / diskTotal * 100) : 0}%)`;
            } catch (_) {}

            const now = moment.tz("Africa/Khartoum").format("HH:mm:ss | YYYY/MM/DD");
            const ping = Math.max(0, Date.now() - (event.timestamp || Date.now()));

            const message = [
                "╮───━ 〘 مـعـلـومـات الـبـوت 〙 ━──►",
                `┃ ⏱️ وقـت الـتـشـغـيـل: ${days} يوم ${hours} ساعة ${minutes} دقيقة ${seconds} ثانية`,
                `┃ ⚡ زمـن الـرد: ${ping} ms`,
                `┃ 🧠 CPU: ${cpuPercent}% ${dots(cpuPercent)}`,
                `┃ 💾 RAM: ${memPercent}% ${dots(memPercent)}`,
                `┃ ├ المستخدم: ${usedMB} MB من ${totalMB} MB`,
                `┃ ├ ذاكرة عملية البوت: ${heapMB} MB`,
                `┃ └ التخزين: ${diskText}`,
                deco.separator,
                "╮────━ 〘 مـعـلـومـات الـنـظـام 〙 ━────►",
                `┃ 🖥️ النظام: ${os.platform()} ${os.arch()}`,
                `┃ ⚙️ أنوية المعالج: ${cpuCount}`,
                `┃ 👥 المجموعات: ${groups}`,
                `┃ 👤 المستخدمون: ${users}`,
                `┃ 📦 الأوامر: ${commands}`,
                `┃ 🕒 التوقيت: ${now}`,
                "┃ 📊 حالة البوت: متصل 🟢",
                deco.separator,
                "╰──────────── ✦ كـاتـي ✦ ────────────╯"
            ].join("\n");

            return api.sendMessage(message, event.threadID, event.messageID);
        } catch (error) {
            console.error("[كاتي/ابتايم]", error);
            return api.sendMessage(`⚠️ تعذر عرض معلومات التشغيل: ${error.message}`, event.threadID, event.messageID);
        }
    }
};
