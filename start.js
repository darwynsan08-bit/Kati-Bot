const { spawn } = require('child_process');
const chalk = require('chalk');

// إبقاء الخدمة صاحية على Render (المجاني ينام بعد 15 دقيقة بدون زيارات)
const SELF_URL = process.env.RENDER_EXTERNAL_URL;
if (SELF_URL) {
    const ping = () => {
        const t0 = Date.now();
        fetch(SELF_URL)
            .then(r => console.log(chalk.gray(` [ PING ] ${r.status} - ${Date.now() - t0}ms`)))
            .catch(e => console.log(chalk.gray(` [ PING ] فشل: ${e.message}`)));
    };
    setInterval(ping, 4 * 60 * 1000);
}

// مراقبة الذاكرة: لو قربت من 512MB يبطأ البوت أو يعيد التشغيل
let childPid = null;
setInterval(() => {
    if (!childPid) return;
    try {
        const status = require('fs').readFileSync(`/proc/${childPid}/status`, 'utf8');
        const m = status.match(/VmRSS:\s+(\d+)\s+kB/);
        if (m) console.log(chalk.gray(` [ MEM ] ${Math.round(m[1] / 1024)}MB`));
    } catch (e) {}
}, 5 * 60 * 1000);

let restarts = 0;

function startBot() {
    console.log(chalk.cyan(' [ SYSTEM ] ') + chalk.white('جاري تشغيل البوت...'));

    const child = spawn(process.execPath, ['--max-old-space-size=400', '--dns-result-order=ipv4first', '--require', './profiler.js', 'index.js'], {
        cwd: __dirname,
        stdio: 'inherit',
        env: { ...process.env, UV_THREADPOOL_SIZE: '8' }
    });
    childPid = child.pid;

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
