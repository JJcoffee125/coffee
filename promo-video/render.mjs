import fs from 'node:fs/promises';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import ffmpegPath from 'ffmpeg-static';
import { startPromoServer } from './server.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const FPS = 30;
const DURATION_SEC = 20;
const TOTAL_FRAMES = FPS * DURATION_SEC; // 600 frames
const OUTPUT_MP4 = path.join(__dirname, 'kavovy-denik-promo.mp4');
const PREVIEW_DIR = path.join(__dirname, 'preview-frames');
const KEYFRAMES = new Set([15, 165, 315, 390, 456, 534, 580]);

const EDGE_PATHS = [
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
];

async function findBrowserExecutable() {
    for (const p of EDGE_PATHS) {
        try {
            await fs.access(p);
            return p;
        } catch {}
    }
    throw new Error('Nenalezen prohlížeč Microsoft Edge ani Google Chrome.');
}

async function main() {
    if (!ffmpegPath) {
        throw new Error('ffmpeg-static nevrátil cestu ke spustitelnému souboru.');
    }

    const executablePath = await findBrowserExecutable();
    await fs.mkdir(PREVIEW_DIR, { recursive: true });

    const srv = await startPromoServer(0);
    const stageUrl = `http://127.0.0.1:${srv.port}/promo-video/stage.html`;
    console.log(`Lokální server spuštěn na portu ${srv.port}`);

    const browser = await chromium.launch({
        executablePath,
        headless: true,
        args: [
            '--disable-gpu-vsync',
            '--headless=new',
            '--no-sandbox'
        ]
    });

    const ffmpegArgs = [
        '-y',
        '-framerate', String(FPS),
        '-f', 'image2pipe',
        '-vcodec', 'png',
        '-i', '-',
        '-c:v', 'libx264',
        '-pix_fmt', 'yuv420p',
        '-crf', '17',
        '-preset', 'medium',
        '-movflags', '+faststart',
        OUTPUT_MP4
    ];

    const ffmpegProc = spawn(ffmpegPath, ffmpegArgs, {
        stdio: ['pipe', 'pipe', 'pipe']
    });

    let ffmpegStderr = '';
    ffmpegProc.stderr.on('data', (chunk) => {
        ffmpegStderr += chunk.toString();
    });

    const ffmpegExitPromise = new Promise((resolve, reject) => {
        ffmpegProc.on('error', reject);
        ffmpegProc.on('close', (code) => {
            if (code === 0) resolve();
            else reject(new Error(`FFmpeg skončil s kódem ${code}:\n${ffmpegStderr}`));
        });
    });

    try {
        const context = await browser.newContext({
            viewport: { width: 1920, height: 1080 },
            deviceScaleFactor: 1
        });
        const page = await context.newPage();

        await page.goto(stageUrl, { waitUntil: 'networkidle', timeout: 30000 });
        await page.waitForFunction(() => Boolean(window.isPromoReady && window.isPromoReady()), { timeout: 20000 });

        // Wait for fonts in both parent stage and embedded iframe
        await page.evaluate(async () => {
            await document.fonts.ready;
            const frame = document.getElementById('appFrame');
            if (frame && frame.contentDocument && frame.contentDocument.fonts) {
                await frame.contentDocument.fonts.ready;
            }
        });

        // Pre-warm Leaflet map tiles once so map scene renders crisp tiles
        await page.evaluate(() => window.setPromoTime(15.0));
        try {
            await page.waitForFunction(() => Boolean(window.isPromoMapTilesLoaded && window.isPromoMapTilesLoaded()), { timeout: 8000 });
        } catch {
            console.warn('Upozornění: načtení mapových dlaždic trvalo déle, pokračuji...');
        }
        await page.waitForTimeout(900);

        // Reset back to t=0 before capturing
        await page.evaluate(() => window.setPromoTime(0));
        await page.waitForTimeout(200);

        let waitedForMapOnCapture = false;

        for (let frame = 0; frame < TOTAL_FRAMES; frame++) {
            const t = frame / FPS;

            await page.evaluate(async (timeSec) => {
                window.setPromoTime(timeSec);
                await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
            }, t);

            if (t >= 14.2 && !waitedForMapOnCapture) {
                waitedForMapOnCapture = true;
                try {
                    await page.waitForFunction(() => Boolean(window.isPromoMapTilesLoaded && window.isPromoMapTilesLoaded()), { timeout: 5000 });
                } catch {}
                await page.waitForTimeout(600);
            }

            const pngBuffer = await page.screenshot({ type: 'png' });

            if (KEYFRAMES.has(frame)) {
                const kfPath = path.join(PREVIEW_DIR, `frame_${String(frame).padStart(4, '0')}.png`);
                await fs.writeFile(kfPath, pngBuffer);
            }

            if (!ffmpegProc.stdin.write(pngBuffer)) {
                await new Promise((resolve) => ffmpegProc.stdin.once('drain', resolve));
            }

            if (frame % 60 === 0 || frame === TOTAL_FRAMES - 1) {
                console.log(`Renderováno ${frame + 1} / ${TOTAL_FRAMES} snímků (${t.toFixed(1)} s)`);
            }
        }

        ffmpegProc.stdin.end();
        await ffmpegExitPromise;

        const stats = await fs.stat(OUTPUT_MP4);
        const mb = (stats.size / (1024 * 1024)).toFixed(2);
        console.log(`Hotovo! Video uloženo: ${OUTPUT_MP4} (${mb} MB)`);
    } finally {
        await browser.close();
        await srv.close();
    }
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});
