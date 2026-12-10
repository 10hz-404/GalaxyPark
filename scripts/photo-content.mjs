function readQuotedField(raw, name) {
  const value = new RegExp(`^\\[${name}\\][ \\t]*\\r?\\n\\s*("[^\\r\\n]*")`, "m").exec(raw)?.[1];
  if (!value) return "";

  try {
    return JSON.parse(value);
  } catch {
    return value.slice(1, -1);
  }
}

export function readPhotoTitle(raw) {
  return readQuotedField(raw, "title");
}

export function photoSlugFromTitle(title) {
  return title
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function readPhotoSlug(raw, title = readPhotoTitle(raw)) {
  return photoSlugFromTitle(readQuotedField(raw, "slug") || title);
}

export function readPhotoUrls(raw) {
  const block = /\[photos\]([^\[]*)/.exec(raw)?.[1] ?? "";
  return block
    .split(/\r?\n/)
    .map((line) => line.replace(/^[",\s]+|[",\s]+$/g, ""))
    .filter(Boolean);
}
