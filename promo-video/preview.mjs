import { startPromoServer } from './server.mjs';

const port = Number(process.env.PORT || 4173);
const srv = await startPromoServer(port);
const url = `http://127.0.0.1:${srv.port}/promo-video/stage.html?autoplay=1`;

console.log('Kávový Deník — živý náhled promo videa běží na:');
console.log(url);
console.log('Pro ukončení stiskněte Ctrl+C.');
