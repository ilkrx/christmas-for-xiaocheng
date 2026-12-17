import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const attachments = [
  'cf61a4e0-a4fb-4826-9955-19a8879b35d1',
  '4692ab63-c93d-43b9-a5bf-b26275e2bcaf',
  '34914af7-23bc-4e5c-9b9b-94e5ed4a6200',
  '504b04b7-d83a-4f06-b937-5cae8672cfe8',
  'c85205cb-6805-4d0d-8fd9-2952ec2bd74b',
  '6b9840dc-e0f0-40d3-8178-fd54b37e9955',
  '05ae2b3f-26fc-4877-91b9-34a93d4bc4b9',
  '9a3a1b50-4505-4ea6-8104-e159bdde3abb',
  '8f5ffafc-9924-46a1-9634-804cc73cda61',
  'a494c8e0-4cfe-4ec6-b26f-53a63ad396c5',
  '4aadac89-6ff4-4edb-8120-068f9c40d52f',
  'bbe6296e-9a6d-4600-84ee-dc02de1891d2',
  'f51ddd17-c010-4630-bcff-5cf84ea4d408',
  '681ad9cc-c9b5-4ff4-b7de-79a52a588422',
  'bb26e946-caa5-4593-971f-4294777937d7',
  'd1e1ee4e-7680-4f89-bcdd-b44f73a6438f',
];

const source = process.argv[2] || path.join(process.env.LOCALAPPDATA, 'Temp');
await fs.mkdir('public/photos', { recursive: true });
const photos = [];
for (const [index, id] of attachments.entries()) {
  const filename = `photo-${String(index + 1).padStart(2, '0')}.webp`;
  const input = path.join(source, `codex-clipboard-${id}.jpg`);
  let image = sharp(input).rotate();
  // The dog attachment contains large black letterboxes; retain its actual photo.
  if (index === 10) image = image.extract({ left: 0, top: 438, width: 720, height: 405 });
  const result = await image.resize({ width: 1440, height: 1440, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 88, effort: 5 }).toFile(path.join('public/photos', filename));
  photos.push({ filename, width: result.width, height: result.height, bytes: result.size });
}
console.log(JSON.stringify({ count: photos.length, totalBytes: photos.reduce((sum, photo) => sum + photo.bytes, 0), photos }, null, 2));
