const { spawn } = require('child_process');
const chalk = require('chalk');

let restarts = 0;

// إبقاء الخدمة صاحية على Render (المجاني ينام بعد 15 دقيقة بدون زيارات)
const SELF_URL = process.env.RENDER_EXTERNAL_URL;
if (SELF_URL) {
    setInterval(() => {
        fetch(SELF_URL).catch(() => {});
    }, 9 * 60 * 1000);
}

function startBot() {
    console.log(chalk.cyan(' [ SYSTEM ] ') + chalk.white('جاري تشغيل البوت...'));

    const child = spawn(process.execPath, ['--max-old-space-size=400', 'index.js'], {
        cwd: __dirname,
        stdio: 'inherit'
    });

    child.on('close', (code) => {
        restarts++;
        const delay = code === 2 ? 1000 : Math.min(5000 * restarts, 30000);
        if (code === 2) {
            restarts = 0;
            console.log(chalk.yellow(' [ SYSTEM ] ') + chalk.white('تم طلب إعادة التشغيل اليدوي. جاري البدء...'));
        } else if (code !== 0) {
            console.log(chalk.red(' [ SYSTEM ] ') + chalk.white(`توقف البوت برمز الخطأ (${code}). إعادة التشغيل بعد ${delay / 1000} ثانية...`));
        } else {
            console.log(chalk.green(' [ SYSTEM ] ') + chalk.white('توقف البوت بشكل طبيعي. إعادة التشغيل...'));
        }
        setTimeout(startBot, delay);
    });

    child.on('error', (err) => {
        console.error(chalk.red(' [ SYSTEM ] ') + chalk.white('فشل بدء العملية:'), err);
        setTimeout(startBot, 10000);
    });
}

console.log(chalk.bold.blue('\n ——————————————————————————————————————————————'));
console.log(chalk.bold.blue(' |       KATIE BOT        |'));
console.log(chalk.bold.blue(' ——————————————————————————————————————————————\n'));

startBot();
