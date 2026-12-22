const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c;
  }
  return table;
})();

export function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export function buildZipBlob(entries) {
  const te = new TextEncoder();
  const parts = [];
  const cdParts = [];
  let offset = 0;

  for (const entry of entries) {
    const pathBytes = te.encode(entry.path);
    const dataBytes = typeof entry.data === "string" ? te.encode(entry.data) : entry.data;
    const crc = crc32(dataBytes);

    // Local file header (30 bytes)
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true);
    lh.setUint16(4, 20, true);
    lh.setUint16(8, 0, true); // store (tanpa kompresi berat di main thread)
    lh.setUint32(14, crc, true);
    lh.setUint32(18, dataBytes.length, true);
    lh.setUint32(22, dataBytes.length, true);
    lh.setUint16(26, pathBytes.length, true);
    parts.push(new Uint8Array(lh.buffer), pathBytes, dataBytes);

    // Central directory entry (46 bytes)
    const cd = new DataView(new ArrayBuffer(46));
    cd.setUint32(0, 0x02014b50, true);
    cd.setUint16(4, 20, true);
    cd.setUint16(6, 20, true);
    cd.setUint16(10, 0, true);
    cd.setUint32(16, crc, true);
    cd.setUint32(20, dataBytes.length, true);
    cd.setUint32(24, dataBytes.length, true);
    cd.setUint16(28, pathBytes.length, true);
    cd.setUint32(42, offset, true);
    cdParts.push(new Uint8Array(cd.buffer), pathBytes);

    offset += 30 + pathBytes.length + dataBytes.length;
  }

  const cdSize = cdParts.reduce((sum, p) => sum + p.length, 0);
  const eocd = new DataView(new ArrayBuffer(22));
  eocd.setUint32(0, 0x06054b50, true);
  eocd.setUint16(8, entries.length, true);
  eocd.setUint16(10, entries.length, true);
  eocd.setUint32(12, cdSize, true);
  eocd.setUint32(16, offset, true);

  return new Blob([...parts, ...cdParts, new Uint8Array(eocd.buffer)], {
    type: "application/zip",
  });
}

function defaultDownloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Tunda revoke agar browser sempat membaca stream download besar
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/**
 * Fixed Batch ZIP writer: selalu mengosongkan buffer antar batch
 * sehingga tidak terjadi kebocoran memori / duplikasi kumulatif.
 */
export function createBatchZipWriter(options = {}) {
  const batchSize = Math.max(1, parseInt(options.batchSize, 10) || 50);
  const filePrefix = options.filePrefix || "chatgpt-export";
  const downloadBlob = options.downloadBlob || defaultDownloadBlob;
  const onBatchSaved = options.onBatchSaved || (() => {});

  let pendingEntries = [];
  let pendingConvoCount = 0;
  let batchIndex = 0;
  let totalBatchesSaved = 0;

  async function addConversation(files) {
    for (const file of files) {
      pendingEntries.push(file);
    }
    pendingConvoCount++;

    if (pendingConvoCount >= batchSize) {
      await flush();
    }
  }

  async function flush() {
    if (!pendingEntries.length) return null;
    batchIndex++;
    const pad = String(batchIndex).padStart(2, "0");
    const filename = `${filePrefix}-part-${pad}.zip`;
    const entryCount = pendingEntries.length;
    const convoCount = pendingConvoCount;
    const blob = buildZipBlob(pendingEntries);

    // Reset total sebelum trigger download agar memori langsung bisa di-GC
    pendingEntries = [];
    pendingConvoCount = 0;

    await downloadBlob(blob, filename);
    totalBatchesSaved++;
    const info = { filename, batchIndex, entryCount, convoCount, byteSize: blob.size };
    onBatchSaved(info);
    return info;
  }

  return {
    addConversation,
    flush,
    getPendingCount: () => pendingConvoCount,
    getBatchesSaved: () => totalBatchesSaved,
  };
}
