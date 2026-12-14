import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const WORKSPACE_ROOT = path.resolve(__dirname, '..');

const MIME_TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.mjs': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.svg': 'image/svg+xml',
    '.webp': 'image/webp',
    '.woff2': 'font/woff2'
};

async function buildPromoAppHtml() {
    const indexPath = path.join(WORKSPACE_ROOT, 'index.html');
    let html = await fs.readFile(indexPath, 'utf8');

    // Replace Firebase CDN scripts with deterministic in-memory mock
    html = html.replace(
        /<script\s+src="https:\/\/www\.gstatic\.com\/firebasejs\/[^"]*firebase-app-compat\.js"[^>]*><\/script>\s*<script\s+src="https:\/\/www\.gstatic\.com\/firebasejs\/[^"]*firebase-auth-compat\.js"[^>]*><\/script>\s*<script\s+src="https:\/\/www\.gstatic\.com\/firebasejs\/[^"]*firebase-database-compat\.js"[^>]*><\/script>/i,
        '<script src="/promo-video/mock-firebase.js"></script>'
    );

    // Replace init + ServiceWorker registration with clean init + promo driver
    html = html.replace(
        /<script>\s*window\.KD\.init\(\);\s*if\s*\('serviceWorker'\s+in\s+navigator\)[\s\S]*?<\/script>/i,
        '<script>window.KD.init();</script>\n    <script src="/promo-video/app-driver.js"></script>'
    );

    return html;
}

export async function startPromoServer(port = 0) {
    const server = http.createServer(async (req, res) => {
        try {
            const url = new URL(req.url || '/', 'http://127.0.0.1');
            const decodedPath = decodeURIComponent(url.pathname);

            if (decodedPath === '/promo-app.html') {
                const html = await buildPromoAppHtml();
                res.writeHead(200, {
                    'Content-Type': 'text/html; charset=utf-8',
                    'Cache-Control': 'no-store'
                });
                res.end(html);
                return;
            }

            const relPath = decodedPath === '/' ? 'index.html' : decodedPath.replace(/^\/+/, '');
            const absPath = path.resolve(WORKSPACE_ROOT, relPath);

            if (!absPath.startsWith(WORKSPACE_ROOT + path.sep) && absPath !== WORKSPACE_ROOT) {
                res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
                res.end('Forbidden');
                return;
            }

            const data = await fs.readFile(absPath);
            const ext = path.extname(absPath).toLowerCase();
            res.writeHead(200, {
                'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
                'Cache-Control': 'no-store'
            });
            res.end(data);
        } catch (err) {
            if (err && err.code === 'ENOENT') {
                res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
                res.end('Not found');
            } else {
                res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
                res.end(String(err));
            }
        }
    });

    await new Promise((resolve) => server.listen(port, '127.0.0.1', resolve));
    const addr = server.address();
    return {
        server,
        port: typeof addr === 'object' && addr ? addr.port : port,
        close: () => new Promise((resolve) => server.close(resolve))
    };
}
