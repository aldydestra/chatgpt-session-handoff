export function isFolderStreamSupported() {
  return typeof window !== "undefined" && typeof window.showDirectoryPicker === "function";
}

async function writeFileToDir(dirHandle, filename, content) {
  const fileHandle = await dirHandle.getFileHandle(filename, { create: true });
  const writable = await fileHandle.createWritable();
  await writable.write(content);
  await writable.close();
}

/**
 * Streaming writer berbasis File System Access API.
 * Menulis setiap file langsung ke disk (RAM nyaris konstan).
 */
export async function createFolderStreamWriter(rootDirHandle) {
  const subDirCache = new Map();

  async function getSubDir(name) {
    if (!name) return rootDirHandle;
    if (subDirCache.has(name)) return subDirCache.get(name);
    const handle = await rootDirHandle.getDirectoryHandle(name, { create: true });
    subDirCache.set(name, handle);
    return handle;
  }

  let writtenCount = 0;

  async function addConversation(files) {
    for (const file of files) {
      const parts = String(file.path || "").split("/").filter(Boolean);
      const filename = parts.pop();
      const folder = parts.join("/");
      let targetDir = rootDirHandle;
      if (folder) {
        const segments = folder.split("/");
        let current = "";
        for (const seg of segments) {
          current = current ? `${current}/${seg}` : seg;
          targetDir = await getSubDir(current);
        }
      }
      await writeFileToDir(targetDir, filename, file.data);
      writtenCount++;
    }
  }

  async function flush() {
    return { writtenCount };
  }

  return {
    addConversation,
    flush,
    getWrittenCount: () => writtenCount,
  };
}
