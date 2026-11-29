import { describe, expect, it } from "vitest";
import { fitWithin, sniffImageType, stripJpegMetadata } from "./image";

describe("sniffImageType (SEC-07: uploads limited by real type)", () => {
  it("detects JPEG and WebP by magic bytes", () => {
    expect(sniffImageType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0]))).toBe("image/jpeg");
    const webp = new TextEncoder().encode("RIFF\0\0\0\0WEBPVP8 ");
    expect(sniffImageType(webp)).toBe("image/webp");
  });

  it("rejects everything else, even if named .jpg", () => {
    expect(sniffImageType(new TextEncoder().encode("<html><script>"))).toBeNull();
    expect(sniffImageType(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toBeNull(); // PNG
    expect(sniffImageType(new Uint8Array([]))).toBeNull();
  });
});

describe("fitWithin (resize to max 1568 px on the long edge)", () => {
  it.each([
    [4032, 3024, { width: 1568, height: 1176 }],
    [3024, 4032, { width: 1176, height: 1568 }],
    [800, 600, { width: 800, height: 600 }],
    [1568, 1568, { width: 1568, height: 1568 }],
  ])("%ix%i", (w, h, expected) => {
    expect(fitWithin(w, h)).toEqual(expected);
  });
});

describe("stripJpegMetadata (no EXIF/GPS leaves the phone)", () => {
  const seg = (marker: number, payload: string) => {
    const p = new TextEncoder().encode(payload);
    return [0xff, marker, (p.length + 2) >> 8, (p.length + 2) & 0xff, ...p];
  };
  const jpeg = new Uint8Array([
    0xff,
    0xd8,
    ...seg(0xe0, "JFIF\0"),
    ...seg(0xe1, "Exif\0\0GPSLatitude-31.42"),
    ...seg(0xe2, "ICC_PROFILE\0"),
    ...seg(0xed, "Photoshop IPTC"),
    ...seg(0xfe, "comment"),
    ...seg(0xdb, "QT"),
    0xff,
    0xda,
    0x00,
    0x02,
    1,
    2,
    3,
    0xff,
    0xd9,
  ]);
  const text = (b: Uint8Array) => new TextDecoder("latin1").decode(b);

  it("drops EXIF, IPTC and comments; keeps JFIF, ICC, tables and image data", () => {
    const out = text(stripJpegMetadata(jpeg));
    expect(out).not.toContain("Exif");
    expect(out).not.toContain("GPS");
    expect(out).not.toContain("IPTC");
    expect(out).not.toContain("comment");
    expect(out).toContain("JFIF");
    expect(out).toContain("ICC_PROFILE");
    expect(out).toContain("QT");
    expect(out.endsWith("\x01\x02\x03\xff\xd9")).toBe(true);
  });

  it("leaves non-JPEG or malformed input untouched", () => {
    const notJpeg = new Uint8Array([1, 2, 3, 4]);
    expect(stripJpegMetadata(notJpeg)).toBe(notJpeg);
    const truncated = new Uint8Array([0xff, 0xd8, 0xff, 0xe1, 0xff, 0xff]);
    expect(stripJpegMetadata(truncated)).toBe(truncated);
  });
});
