/**
 * Strips EXIF/GPS/XMP metadata segments from JPEG and PNG image buffers
 * before storing or serving uploaded profile photos.
 */
function stripExifFromBuffer(buffer, mimetype) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return buffer;

  if (mimetype === 'image/jpeg' || mimetype === 'image/jpg') {
    // Check JPEG SOI marker (0xFF 0xD8)
    if (buffer[0] !== 0xff || buffer[1] !== 0xd8) return buffer;
    const chunks = [buffer.subarray(0, 2)];
    let offset = 2;
    while (offset + 4 <= buffer.length) {
      if (buffer[offset] !== 0xff) break;
      const marker = buffer[offset + 1];
      // SOS (Start of Scan, 0xDA) or EOI (0xD9) -> copy remainder verbatim
      if (marker === 0xda || marker === 0xd9) {
        chunks.push(buffer.subarray(offset));
        return Buffer.concat(chunks);
      }
      // Standalone markers without length
      if (marker === 0x00 || (marker >= 0xd0 && marker <= 0xd8)) {
        chunks.push(buffer.subarray(offset, offset + 2));
        offset += 2;
        continue;
      }
      const segmentLength = buffer.readUInt16BE(offset + 2);
      const nextOffset = offset + 2 + segmentLength;
      if (nextOffset > buffer.length) break;
      // Drop APP1 (0xE1 EXIF/XMP), APP2 (0xE2 ICC/MPF), APP13 (0xED IPTC), COM (0xFE)
      const stripMarkers = new Set([0xe1, 0xe2, 0xed, 0xfe]);
      if (!stripMarkers.has(marker)) {
        chunks.push(buffer.subarray(offset, nextOffset));
      }
      offset = nextOffset;
    }
    return Buffer.concat(chunks);
  }

  if (mimetype === 'image/png') {
    const pngSig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
    if (!buffer.subarray(0, 8).equals(pngSig)) return buffer;
    const chunks = [pngSig];
    let offset = 8;
    const stripTypes = new Set(['eXIf', 'tEXt', 'zTXt', 'iTXt']);
    while (offset + 12 <= buffer.length) {
      const length = buffer.readUInt32BE(offset);
      const type = buffer.toString('ascii', offset + 4, offset + 8);
      const totalChunkLen = 12 + length;
      if (offset + totalChunkLen > buffer.length) break;
      if (!stripTypes.has(type)) {
        chunks.push(buffer.subarray(offset, offset + totalChunkLen));
      }
      offset += totalChunkLen;
      if (type === 'IEND') break;
    }
    return Buffer.concat(chunks);
  }

  return buffer;
}

module.exports = { stripExifFromBuffer };
