/**
 * Pure-JS image magic-byte inspection and metadata stripper.
 * Removes EXIF/XMP/comment segments from JPEGs (APP1..APP15, COM) and non-essential
 * ancillary text/metadata chunks from PNGs (eXIf, tEXt, zTXt, iTXt, tIME, pHYs) so
 * uploaded citizen images do not carry camera GPS tags or device identifiers.
 */

export function detectImageType(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'png';
  }

  return null;
}

export function stripJpegMetadata(buffer) {
  if (buffer.length < 4 || buffer[0] !== 0xff || buffer[1] !== 0xd8) {
    return buffer;
  }

  const output = [Buffer.from([0xff, 0xd8])];
  let offset = 2;

  while (offset < buffer.length) {
    if (buffer[offset] !== 0xff) {
      // Unexpected byte outside marker stream; copy remainder safely
      output.push(buffer.subarray(offset));
      break;
    }

    // Skip padding 0xFF bytes
    while (offset < buffer.length && buffer[offset] === 0xff) {
      offset += 1;
    }
    if (offset >= buffer.length) break;

    const marker = buffer[offset];
    offset += 1;

    // Start of Scan (0xDA) or End of Image (0xD9): copy rest verbatim
    if (marker === 0xda) {
      output.push(Buffer.from([0xff, marker]));
      output.push(buffer.subarray(offset));
      break;
    }
    if (marker === 0xd9) {
      output.push(Buffer.from([0xff, marker]));
      break;
    }

    // Standalone markers without length (RST0..RST7, TEM)
    if ((marker >= 0xd0 && marker <= 0xd7) || marker === 0x01 || marker === 0x00) {
      output.push(Buffer.from([0xff, marker]));
      continue;
    }

    if (offset + 2 > buffer.length) break;
    const segmentLength = buffer.readUInt16BE(offset);
    if (segmentLength < 2 || offset + segmentLength > buffer.length) break;

    // Strip APP1..APP15 (0xE1..0xEF, includes EXIF/XMP/IPTC) and COM (0xFE).
    // Keep APP0 (JFIF 0xE0) and all frame/quantization/Huffman segments.
    const shouldStrip = (marker >= 0xe1 && marker <= 0xef) || marker === 0xfe;
    if (!shouldStrip) {
      output.push(Buffer.from([0xff, marker]));
      output.push(buffer.subarray(offset, offset + segmentLength));
    }

    offset += segmentLength;
  }

  return Buffer.concat(output);
}

const PNG_CRITICAL_AND_SAFE_CHUNKS = new Set([
  'IHDR',
  'PLTE',
  'IDAT',
  'IEND',
  'tRNS',
  'gAMA',
  'cHRM',
  'sRGB',
  'iCCP'
]);

export function stripPngMetadata(buffer) {
  if (buffer.length < 8) return buffer;
  const output = [buffer.subarray(0, 8)];
  let offset = 8;

  while (offset + 12 <= buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const chunkType = buffer.subarray(offset + 4, offset + 8).toString('ascii');
    const totalChunkSize = 12 + length;

    if (offset + totalChunkSize > buffer.length) {
      break;
    }

    if (PNG_CRITICAL_AND_SAFE_CHUNKS.has(chunkType)) {
      output.push(buffer.subarray(offset, offset + totalChunkSize));
    }

    offset += totalChunkSize;
    if (chunkType === 'IEND') break;
  }

  return Buffer.concat(output);
}

export function stripImageMetadata(buffer) {
  const type = detectImageType(buffer);
  if (type === 'jpeg') {
    return { type: 'jpeg', extension: 'jpg', buffer: stripJpegMetadata(buffer) };
  }
  if (type === 'png') {
    return { type: 'png', extension: 'png', buffer: stripPngMetadata(buffer) };
  }
  return null;
}
