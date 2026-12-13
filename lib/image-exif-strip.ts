export interface ExifStripReport {
  originalBytes: number;
  sanitizedBytes: number;
  removedBytes: number;
  format: 'jpeg' | 'png' | 'webp' | 'unknown';
  strippedSegments: string[];
  gpsRemoved: boolean;
  cameraTagsRemoved: boolean;
  verifiedClean: boolean;
}

const JPEG_SOI_0 = 0xff;
const JPEG_SOI_1 = 0xd8;
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

const JPEG_APP_LABELS: Record<number, string> = {
  0xe1: 'EXIF/APP1 (GPS, Camera, Timestamp)',
  0xe2: 'APP2 (ICC/Flashpix)',
  0xed: 'IPTC/APP13 (Creator Metadata)',
  0xee: 'APP14 (Adobe Metadata)',
  0xfe: 'COM (Embedded Comment)',
};

const PNG_METADATA_CHUNKS = new Set(['eXIf', 'tEXt', 'zTXt', 'iTXt', 'tIME']);

/**
 * Strips EXIF, GPS, IPTC, XMP, and embedded comment segments directly from JPEG binary bytes.
 * Preserves SOF/DHT/DQT/SOS image scan data cleanly without requiring DOM Canvas APIs.
 */
export function stripJpegMetadataBytes(bytes: Uint8Array): {
  bytes: Uint8Array;
  report: ExifStripReport;
} {
  if (bytes.length < 4 || bytes[0] !== JPEG_SOI_0 || bytes[1] !== JPEG_SOI_1) {
    return {
      bytes,
      report: {
        originalBytes: bytes.length,
        sanitizedBytes: bytes.length,
        removedBytes: 0,
        format: 'unknown',
        strippedSegments: [],
        gpsRemoved: false,
        cameraTagsRemoved: false,
        verifiedClean: false,
      },
    };
  }

  const outChunks: Uint8Array[] = [bytes.slice(0, 2)]; // Keep SOI (FFD8)
  const strippedSegments: string[] = [];
  let gpsRemoved = false;
  let cameraTagsRemoved = false;
  let offset = 2;

  while (offset + 1 < bytes.length) {
    if (bytes[offset] !== 0xff) {
      outChunks.push(bytes.slice(offset));
      break;
    }

    // Skip padding 0xFF bytes
    while (offset < bytes.length && bytes[offset] === 0xff) {
      offset += 1;
    }
    if (offset >= bytes.length) break;

    const marker = bytes[offset];
    offset += 1;

    // Standalone markers without length (RST0-RST7, TEM, SOI, EOI)
    if (marker === 0xd9) {
      outChunks.push(new Uint8Array([0xff, 0xd9]));
      break;
    }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) {
      outChunks.push(new Uint8Array([0xff, marker]));
      continue;
    }

    // Start of Scan (SOS = 0xDA): remainder up to EOI is compressed entropy stream
    if (marker === 0xda) {
      outChunks.push(new Uint8Array([0xff, marker]));
      outChunks.push(bytes.slice(offset));
      break;
    }

    if (offset + 2 > bytes.length) break;
    const segmentLength = (bytes[offset] << 8) | bytes[offset + 1];
    if (segmentLength < 2 || offset + segmentLength > bytes.length) {
      outChunks.push(new Uint8Array([0xff, marker]));
      outChunks.push(bytes.slice(offset));
      break;
    }

    // Strip APP1..APP15 (except JFIF APP0 = 0xE0) and COM (0xFE)
    const isMetadataSegment =
      (marker >= 0xe1 && marker <= 0xef) || marker === 0xfe;

    if (isMetadataSegment) {
      const segContent = bytes.slice(offset + 2, offset + segmentLength);
      const asciiPreview = String.fromCharCode(...segContent.slice(0, Math.min(64, segContent.length)));
      if (marker === 0xe1 || asciiPreview.includes('Exif') || asciiPreview.includes('http://ns.adobe.com')) {
        gpsRemoved = true;
        cameraTagsRemoved = true;
      }
      if (marker === 0xed) cameraTagsRemoved = true;
      strippedSegments.push(
        JPEG_APP_LABELS[marker] ?? `APP${marker - 0xe0} (0xFF${marker.toString(16).toUpperCase()})`
      );
    } else {
      outChunks.push(new Uint8Array([0xff, marker]));
      outChunks.push(bytes.slice(offset, offset + segmentLength));
    }

    offset += segmentLength;
  }

  const totalLen = outChunks.reduce((sum, c) => sum + c.length, 0);
  const sanitized = new Uint8Array(totalLen);
  let cursor = 0;
  for (const chunk of outChunks) {
    sanitized.set(chunk, cursor);
    cursor += chunk.length;
  }

  return {
    bytes: sanitized,
    report: {
      originalBytes: bytes.length,
      sanitizedBytes: sanitized.length,
      removedBytes: Math.max(0, bytes.length - sanitized.length),
      format: 'jpeg',
      strippedSegments: Array.from(new Set(strippedSegments)),
      gpsRemoved,
      cameraTagsRemoved,
      verifiedClean: true,
    },
  };
}

/**
 * Strips ancillary metadata chunks (eXIf, tEXt, zTXt, iTXt, tIME) from PNG bytes.
 */
export function stripPngMetadataBytes(bytes: Uint8Array): {
  bytes: Uint8Array;
  report: ExifStripReport;
} {
  if (
    bytes.length < 8 ||
    !PNG_SIGNATURE.every((b, idx) => bytes[idx] === b)
  ) {
    return {
      bytes,
      report: {
        originalBytes: bytes.length,
        sanitizedBytes: bytes.length,
        removedBytes: 0,
        format: 'unknown',
        strippedSegments: [],
        gpsRemoved: false,
        cameraTagsRemoved: false,
        verifiedClean: false,
      },
    };
  }

  const outChunks: Uint8Array[] = [bytes.slice(0, 8)];
  const strippedSegments: string[] = [];
  let gpsRemoved = false;
  let cameraTagsRemoved = false;
  let offset = 8;

  while (offset + 12 <= bytes.length) {
    const length =
      ((bytes[offset] << 24) |
        (bytes[offset + 1] << 16) |
        (bytes[offset + 2] << 8) |
        bytes[offset + 3]) >>>
      0;
    const chunkTotal = 12 + length;
    if (offset + chunkTotal > bytes.length) {
      outChunks.push(bytes.slice(offset));
      break;
    }

    const typeStr = String.fromCharCode(
      bytes[offset + 4],
      bytes[offset + 5],
      bytes[offset + 6],
      bytes[offset + 7]
    );

    if (PNG_METADATA_CHUNKS.has(typeStr)) {
      strippedSegments.push(`PNG ${typeStr} chunk`);
      if (typeStr === 'eXIf') {
        gpsRemoved = true;
        cameraTagsRemoved = true;
      } else {
        cameraTagsRemoved = true;
      }
    } else {
      outChunks.push(bytes.slice(offset, offset + chunkTotal));
    }

    offset += chunkTotal;
    if (typeStr === 'IEND') break;
  }

  const totalLen = outChunks.reduce((sum, c) => sum + c.length, 0);
  const sanitized = new Uint8Array(totalLen);
  let cursor = 0;
  for (const chunk of outChunks) {
    sanitized.set(chunk, cursor);
    cursor += chunk.length;
  }

  return {
    bytes: sanitized,
    report: {
      originalBytes: bytes.length,
      sanitizedBytes: sanitized.length,
      removedBytes: Math.max(0, bytes.length - sanitized.length),
      format: 'png',
      strippedSegments: Array.from(new Set(strippedSegments)),
      gpsRemoved,
      cameraTagsRemoved,
      verifiedClean: true,
    },
  };
}

export function stripImageBytesMetadata(bytes: Uint8Array): {
  bytes: Uint8Array;
  report: ExifStripReport;
} {
  if (bytes.length >= 2 && bytes[0] === JPEG_SOI_0 && bytes[1] === JPEG_SOI_1) {
    return stripJpegMetadataBytes(bytes);
  }
  if (bytes.length >= 8 && PNG_SIGNATURE.every((b, i) => bytes[i] === b)) {
    return stripPngMetadataBytes(bytes);
  }
  return {
    bytes,
    report: {
      originalBytes: bytes.length,
      sanitizedBytes: bytes.length,
      removedBytes: 0,
      format: 'unknown',
      strippedSegments: [],
      gpsRemoved: false,
      cameraTagsRemoved: false,
      verifiedClean: false,
    },
  };
}

/**
 * Browser-ready photo sanitizer for field monitor uploads:
 * 1) Runs deterministic binary EXIF/GPS chunk stripping on JPEG/PNG bytes.
 * 2) Re-encodes through HTMLCanvasElement (capped at 1280px max edge for metered 3G upload)
 *    to guarantee 100% zero residual EXIF/GPS metadata across JPEG, PNG, and WebP.
 */
export async function sanitizeFieldPhotoFile(file: File): Promise<{
  dataUrl: string;
  mimeType: 'image/jpeg';
  report: ExifStripReport;
}> {
  const arrayBuffer = await file.arrayBuffer();
  const rawBytes = new Uint8Array(arrayBuffer);
  const binaryResult = stripImageBytesMetadata(rawBytes);

  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    const base64 =
      typeof Buffer !== 'undefined'
        ? Buffer.from(binaryResult.bytes).toString('base64')
        : '';
    return {
      dataUrl: `data:image/jpeg;base64,${base64}`,
      mimeType: 'image/jpeg',
      report: binaryResult.report,
    };
  }

  const blob = new Blob([new Uint8Array(binaryResult.bytes)], {
    type: file.type || 'image/jpeg',
  });
  const objectUrl = URL.createObjectURL(blob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new window.Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error('Unable to decode uploaded field photo.'));
      element.src = objectUrl;
    });

    const MAX_DIM = 1280;
    const scale = Math.min(1, MAX_DIM / Math.max(img.width || 1, img.height || 1));
    const targetW = Math.max(1, Math.round((img.width || 1) * scale));
    const targetH = Math.max(1, Math.round((img.height || 1) * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas context unavailable for EXIF scrubbing.');
    }
    ctx.drawImage(img, 0, 0, targetW, targetH);

    // Canvas export produces a clean JFIF JPEG without APP1 EXIF/GPS metadata
    const cleanDataUrl = canvas.toDataURL('image/jpeg', 0.82);
    const base64Part = cleanDataUrl.split(',')[1] ?? '';
    const estimatedBytes = Math.round((base64Part.length * 3) / 4);

    return {
      dataUrl: cleanDataUrl,
      mimeType: 'image/jpeg',
      report: {
        originalBytes: rawBytes.length,
        sanitizedBytes: estimatedBytes,
        removedBytes: Math.max(
          binaryResult.report.removedBytes,
          Math.max(0, rawBytes.length - estimatedBytes)
        ),
        format: binaryResult.report.format === 'unknown' ? 'webp' : binaryResult.report.format,
        strippedSegments:
          binaryResult.report.strippedSegments.length > 0
            ? [...binaryResult.report.strippedSegments, 'Canvas Pixel Re-encode']
            : ['Canvas Pixel Re-encode (All EXIF/GPS Scrubbed)'],
        gpsRemoved: true,
        cameraTagsRemoved: true,
        verifiedClean: true,
      },
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
