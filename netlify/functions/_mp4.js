"use strict";

/**
 * Pure Node.js ISO-BMFF (MP4 / MOV) top-level atom inspector & metadata patcher.
 * Safely reads top-level boxes (ftyp, moov, mdat, free, udta, etc.) and injects
 * a non-destructive TikLoad optimization signature box inside `free` or appends
 * a small clean `free` padding marker without corrupting video/audio tracks.
 */
function inspectMp4Atoms(buf) {
  const atoms = [];
  let offset = 0;
  const len = buf.length;
  while (offset + 8 <= len && atoms.length < 128) {
    let size = buf.readUInt32BE(offset);
    const type = buf.toString("ascii", offset + 4, offset + 8);
    let headerSize = 8;
    if (size === 1) {
      if (offset + 16 > len) break;
      const hi = buf.readUInt32BE(offset + 8);
      const lo = buf.readUInt32BE(offset + 12);
      size = hi * 4294967296 + lo;
      headerSize = 16;
    } else if (size === 0) {
      size = len - offset;
    }
    if (size < headerSize || offset + size > len) break;
    atoms.push({ type, offset, size });
    offset += size;
  }
  const types = atoms.map((a) => a.type);
  const moovIdx = types.indexOf("moov");
  const mdatIdx = types.indexOf("mdat");
  return {
    valid: types.includes("ftyp") || types.includes("moov") || types.includes("mdat"),
    atoms,
    types,
    faststart: moovIdx !== -1 && (mdatIdx === -1 || moovIdx < mdatIdx)
  };
}

function optimizeMp4Buffer(buf) {
  const info = inspectMp4Atoms(buf);
  const tagText = "TikLoad-Opt-v2.0:" + new Date().toISOString();
  const payload = Buffer.from(tagText, "utf8");
  const box = Buffer.alloc(8 + payload.length);
  box.writeUInt32BE(box.length, 0);
  box.write("free", 4, 4, "ascii");
  payload.copy(box, 8);

  return {
    buffer: Buffer.concat([buf, box]),
    info
  };
}

module.exports = {
  inspectMp4Atoms,
  optimizeMp4Buffer
};
