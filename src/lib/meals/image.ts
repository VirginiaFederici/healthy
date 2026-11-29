export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
export const MAX_LONG_EDGE_PX = 1568;

/** Detects the real image type from the first bytes; never trust the file name or MIME header. */
export function sniffImageType(bytes: Uint8Array): "image/jpeg" | "image/webp" | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.slice(from, to));
  if (bytes.length >= 12 && ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  return null;
}

/** Target size keeping aspect ratio, never upscaling. */
export function fitWithin(width: number, height: number, maxEdge = MAX_LONG_EDGE_PX) {
  const scale = Math.min(1, maxEdge / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/**
 * Removes metadata segments from a JPEG: APP1 (EXIF incl. GPS, XMP), APP13 (IPTC) and every
 * other APPn except APP0 (JFIF) and APP2 (ICC colour profile), plus comments (COM).
 * Some browsers (Safari) write a small EXIF block even when re-encoding through a canvas.
 * Returns the input unchanged if it isn't a well-formed JPEG.
 */
export function stripJpegMetadata(bytes: Uint8Array): Uint8Array {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return bytes;
  const keep: Uint8Array[] = [bytes.subarray(0, 2)];
  let i = 2;
  while (i + 4 <= bytes.length) {
    if (bytes[i] !== 0xff) return bytes; // malformed: don't risk corrupting the image
    const marker = bytes[i + 1];
    if (marker === 0xda) {
      keep.push(bytes.subarray(i)); // start of scan: image data until the end
      break;
    }
    const length = (bytes[i + 2] << 8) | bytes[i + 3];
    if (length < 2 || i + 2 + length > bytes.length) return bytes;
    const isApp = marker >= 0xe0 && marker <= 0xef;
    const drop = (isApp && marker !== 0xe0 && marker !== 0xe2) || marker === 0xfe;
    if (!drop) keep.push(bytes.subarray(i, i + 2 + length));
    i += 2 + length;
  }
  const out = new Uint8Array(keep.reduce((n, part) => n + part.length, 0));
  let offset = 0;
  for (const part of keep) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}
