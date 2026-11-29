import { ImageManipulator, SaveFormat, type ImageRef } from 'expo-image-manipulator';

import { persistCompressed } from './mediaStore';

const MAX_WIDTH = 1280;
const JPEG_QUALITY = 0.72;

export async function compressAndStore(sourceUri: string, relativePath: string): Promise<void> {
  const context = ImageManipulator.manipulate(sourceUri);
  let rendered: ImageRef | null = null;
  try {
    rendered = await context.renderAsync();
    if (rendered.width > MAX_WIDTH) {
      context.resize({ width: MAX_WIDTH });
      const resized = await context.renderAsync();
      rendered.release();
      rendered = resized;
    }
    const saved = await rendered.saveAsync({
      compress: JPEG_QUALITY,
      format: SaveFormat.JPEG,
    });
    await persistCompressed(saved.uri, relativePath);
  } finally {
    rendered?.release();
    context.release();
  }
}
