// Derive every platform icon from the existing Axis mark, without redrawing it.
import sharp from 'sharp';
import { writeFile } from 'node:fs/promises';
const source = 'src/app/icon.png';
const sizes = [16, 32, 48];
const images = await Promise.all(sizes.map(size => sharp(source).resize(size, size).png().toBuffer()));
const header = Buffer.alloc(6 + sizes.length * 16);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(sizes.length, 4);
let offset = header.length;
images.forEach((image, index) => {
  const position = 6 + index * 16;
  header[position] = sizes[index]; header[position + 1] = sizes[index];
  header.writeUInt16LE(1, position + 4); header.writeUInt16LE(32, position + 6);
  header.writeUInt32LE(image.length, position + 8); header.writeUInt32LE(offset, position + 12);
  offset += image.length;
});
await writeFile('src/app/favicon.ico', Buffer.concat([header, ...images]));
await sharp(source).resize(180, 180).png().toFile('src/app/apple-icon.png');
await sharp(source).resize(192, 192).png().toFile('public/axis-icon-192.png');
await sharp(source).resize(512, 512).png().toFile('public/axis-icon-512.png');
