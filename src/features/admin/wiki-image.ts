import sharp from 'sharp';
export async function optimizeWikiImage(buffer: Buffer) {
  if (!buffer.length || buffer.length > 8388608) throw Error('size');
  const image = sharp(buffer, { limitInputPixels: 30000000, animated: false });
  const metadata = await image.metadata();
  if (!metadata.format || !['jpeg', 'png', 'webp'].includes(metadata.format) || (metadata.pages ?? 1) > 1)
    throw Error('format');
  return image
    .rotate()
    .resize(1920, 1920, { fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer({ resolveWithObject: true });
}
