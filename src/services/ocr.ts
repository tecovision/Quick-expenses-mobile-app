import { Image } from 'react-native';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import { recognizeText } from 'expo-mlkit-ocr';

// A receipt's text is large and simple — recognition accuracy doesn't need
// a full-resolution modern-camera photo (often 4000px+), and OCR-ing one
// at full size can be slow or memory-heavy on a low-end Android phone.
const MAX_OCR_DIMENSION = 1600;

function getImageSize(uri: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    Image.getSize(uri, (width, height) => resolve({ width, height }), reject);
  });
}

/**
 * Downscales a shared receipt photo before running on-device OCR on it, if
 * it's larger than OCR actually needs. Falls back to OCR-ing the original
 * image if reading its size or resizing fails for any reason.
 */
export async function recognizeReceiptText(uri: string): ReturnType<typeof recognizeText> {
  let ocrUri = uri;
  try {
    const { width, height } = await getImageSize(uri);
    if (Math.max(width, height) > MAX_OCR_DIMENSION) {
      const resizeAction = height >= width
        ? { resize: { height: MAX_OCR_DIMENSION } }
        : { resize: { width: MAX_OCR_DIMENSION } };
      const resized = await manipulateAsync(uri, [resizeAction], {
        compress: 0.85,
        format: SaveFormat.JPEG,
      });
      ocrUri = resized.uri;
    }
  } catch {
    // Couldn't read dimensions or resize — OCR the original rather than
    // failing the import outright.
  }
  return recognizeText(ocrUri);
}
