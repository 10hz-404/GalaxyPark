/** 从标记段读取带引号的字段，并兼容以前未转义的内容。 */
function readQuotedField(raw, name) {
  const value = new RegExp(`^\\[${name}\\][ \\t]*\\r?\\n\\s*("[^\\r\\n]*")`, "m").exec(raw)?.[1];
  if (!value) return "";

  try {
    return JSON.parse(value);
  } catch {
    return value.slice(1, -1);
  }
}

/** 从相册文本读取展示标题。 */
export function readPhotoTitle(raw) {
  return readQuotedField(raw, "title");
}

/** 将标题规范化为适用于相册路径的字符序列。 */
export function photoSlugFromTitle(title) {
  return title
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** 优先使用相册自定义地址，旧文件回退到标题。 */
export function readPhotoSlug(raw, title = readPhotoTitle(raw)) {
  return photoSlugFromTitle(readQuotedField(raw, "slug") || title);
}

/** 按文件中原有顺序读取照片 URL。 */
export function readPhotoUrls(raw) {
  const block = /\[photos\]([^\[]*)/.exec(raw)?.[1] ?? "";
  return block
    .split(/\r?\n/)
    .map(/** 清理照片路径周围的引号、逗号和空格。 */ (line) => line.replace(/^[",\s]+|[",\s]+$/g, ""))
    .filter(Boolean);
}

/** 读取相册文本中的展示字段和照片顺序。 */
export function parsePhotoAlbum(raw) {
  const title = readPhotoTitle(raw);
  return {
    title,
    slug: readPhotoSlug(raw, title),
    date: /\[date\]\s*\n"([^"]+)"/m.exec(raw)?.[1] ?? "",
    content: /\[content\]\s*\n([\s\S]*)/m.exec(raw)?.[1]?.trim() ?? "",
    photoUrls: readPhotoUrls(raw),
  };
}
