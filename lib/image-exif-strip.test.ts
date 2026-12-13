import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  stripImageBytesMetadata,
  stripJpegMetadataBytes,
  stripPngMetadataBytes,
} from './image-exif-strip';

function buildUint32BE(val: number): [number, number, number, number] {
  return [(val >>> 24) & 0xff, (val >>> 16) & 0xff, (val >>> 8) & 0xff, val & 0xff];
}

describe('Automatic EXIF/GPS Metadata Stripper', () => {
  it('strips APP1 EXIF/GPS and COM comment segments from JPEG binaries while preserving SOS image bytes', () => {
    // Synthetic JPEG: SOI (FFD8) + APP1 "Exif\0\0GPS" + COM "Secret" + SOS (FFDA) + scan payload + EOI (FFD9)
    const app1Payload = Array.from(Buffer.from('Exif\0\0GPS_LAT_0.47', 'ascii'));
    const app1Len = app1Payload.length + 2;
    const comPayload = Array.from(Buffer.from('Camera=Pixel', 'ascii'));
    const comLen = comPayload.length + 2;

    const syntheticJpeg = new Uint8Array([
      0xff, 0xd8, // SOI
      0xff, 0xe1, (app1Len >> 8) & 0xff, app1Len & 0xff, ...app1Payload, // APP1 EXIF
      0xff, 0xfe, (comLen >> 8) & 0xff, comLen & 0xff, ...comPayload, // COM
      0xff, 0xda, 0x00, 0x08, 0x01, 0x02, 0x03, 0x04, // SOS start
      0xff, 0xd9, // EOI
    ]);

    const { bytes, report } = stripJpegMetadataBytes(syntheticJpeg);
    assert.equal(report.format, 'jpeg');
    assert.equal(report.verifiedClean, true);
    assert.equal(report.gpsRemoved, true);
    assert.equal(report.cameraTagsRemoved, true);
    assert.ok(report.removedBytes > 0);
    assert.ok(report.strippedSegments.some((s) => s.includes('EXIF/APP1')));
    assert.ok(report.strippedSegments.some((s) => s.includes('COM')));

    // Verify clean bytes start with SOI and contain SOS without Exif ASCII
    assert.equal(bytes[0], 0xff);
    assert.equal(bytes[1], 0xd8);
    const ascii = Buffer.from(bytes).toString('latin1');
    assert.ok(!ascii.includes('GPS_LAT_0.47'));
    assert.ok(!ascii.includes('Camera=Pixel'));
  });

  it('strips PNG eXIf and tEXt chunks while keeping IHDR and IEND intact', () => {
    const makePngChunk = (type: string, data: Uint8Array): number[] => {
      const lenBytes = buildUint32BE(data.length);
      const typeBytes = Array.from(Buffer.from(type, 'ascii'));
      const crc = [0x00, 0x00, 0x00, 0x00];
      return [...lenBytes, ...typeBytes, ...Array.from(data), ...crc];
    };

    const pngSig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
    const ihdr = makePngChunk('IHDR', new Uint8Array(13));
    const exif = makePngChunk('eXIf', new Uint8Array([0x4d, 0x4d, 0x00, 0x2a]));
    const text = makePngChunk('tEXt', Buffer.from('Software\0FieldCam', 'ascii'));
    const iend = makePngChunk('IEND', new Uint8Array(0));

    const syntheticPng = new Uint8Array([...pngSig, ...ihdr, ...exif, ...text, ...iend]);
    const { bytes, report } = stripImageBytesMetadata(syntheticPng);

    assert.equal(report.format, 'png');
    assert.equal(report.verifiedClean, true);
    assert.equal(report.gpsRemoved, true);
    assert.ok(report.strippedSegments.includes('PNG eXIf chunk'));
    assert.ok(report.strippedSegments.includes('PNG tEXt chunk'));

    const cleanAscii = Buffer.from(bytes).toString('latin1');
    assert.ok(cleanAscii.includes('IHDR'));
    assert.ok(cleanAscii.includes('IEND'));
    assert.ok(!cleanAscii.includes('eXIf'));
    assert.ok(!cleanAscii.includes('FieldCam'));

    // Re-running on clean PNG removes 0 bytes
    const secondPass = stripPngMetadataBytes(bytes);
    assert.equal(secondPass.report.removedBytes, 0);
  });
});
