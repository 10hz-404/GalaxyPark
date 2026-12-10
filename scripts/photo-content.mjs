export function readPhotoUrls(raw) {
  const block = /\[photos\]([^\[]*)/.exec(raw)?.[1] ?? "";
  return block
    .split(/\r?\n/)
    .map((line) => line.replace(/^[",\s]+|[",\s]+$/g, ""))
    .filter(Boolean);
}
