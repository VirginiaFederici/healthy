import { fitWithin, stripJpegMetadata } from "./image";

export interface PreparedImage {
  blob: Blob;
  width: number;
  height: number;
}

/**
 * Browser only. Resizes to max 1568 px on the long edge and re-encodes as JPEG ~80 %.
 * Re-encoding through a canvas drops the original metadata (incl. EXIF GPS); stripJpegMetadata
 * then removes any EXIF block the browser itself adds (Safari does).
 * `imageOrientation: "from-image"` applies the EXIF rotation before it is discarded.
 */
export async function prepareImage(file: File): Promise<PreparedImage> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    const { width, height } = fitWithin(bitmap.width, bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas 2d not available");
    ctx.drawImage(bitmap, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.8),
    );
    if (!blob) throw new Error("could not encode JPEG");
    const clean = stripJpegMetadata(new Uint8Array(await blob.arrayBuffer()));
    return { blob: new Blob([clean as BlobPart], { type: "image/jpeg" }), width, height };
  } finally {
    bitmap.close();
  }
}
