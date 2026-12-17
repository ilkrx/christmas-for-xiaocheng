import fs from 'node:fs/promises';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { createWriteStream } from 'node:fs';

const html = await fs.readFile('.firecrawl/douyin.html', 'utf8');
const video = html.match(/<video\b[\s\S]*?<\/video>/i)?.[0] || '';
const tag = video.match(/\bsrc="([^"]+)"/i);
if (!tag) throw new Error('The reference page did not expose a video source.');
const url = tag[1].replaceAll('&amp;', '&');
console.log(`Fetching the requested reference from ${new URL(url).hostname}`);
const response = await fetch(url, {
  headers: { Referer: 'https://www.douyin.com/', 'User-Agent': 'Mozilla/5.0' },
  signal: AbortSignal.timeout(45000),
});
console.log(`Response ${response.status}, content type ${response.headers.get('content-type')}`);
if (!response.ok) throw new Error('The reference media is unavailable.');
await pipeline(Readable.fromWeb(response.body), createWriteStream('.firecrawl/reference.mp4'));
const stat = await fs.stat('.firecrawl/reference.mp4');
console.log(`Saved ${stat.size} bytes`);
