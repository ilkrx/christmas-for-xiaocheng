import fs from 'node:fs/promises';
import path from 'node:path';
import QRCode from 'qrcode';
import jsQR from 'jsqr';
import sharp from 'sharp';

const target = 'https://ilkrx.github.io/christmas-for-xiaocheng/';
const output = path.resolve('artifacts/xiaocheng-christmas-qrcode.png');
await fs.mkdir(path.dirname(output), { recursive: true });
await QRCode.toFile(output, target, {
  width: 1200,
  margin: 4,
  errorCorrectionLevel: 'H',
  color: { dark: '#24151F', light: '#FFFFFF' },
});
const { data, info } = await sharp(output).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const decoded = jsQR(new Uint8ClampedArray(data), info.width, info.height);
if (decoded?.data !== target) throw new Error(`QR verification failed: ${decoded?.data}`);
console.log(JSON.stringify({ file: output, width: info.width, height: info.height, decoded: decoded.data }, null, 2));
