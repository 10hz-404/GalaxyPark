const cacheName = "galaxy-park-original-photos-v1";
const expiresHeader = "X-Galaxy-Photo-Expires";
const maxEntries = 4;
const maxCacheableBytes = 50 * 1024 * 1024;

export async function openOriginalPhotoCache(url: string) {
  if (new URL(url, location.href).origin !== location.origin || !("caches" in window)) return;
  return caches.open(cacheName).catch(() => undefined);
}

export async function readOriginalPhoto(cache: Cache, url: string) {
  try {
    const response = await cache.match(url);
    if (!response) return;
    if (Number(response.headers.get(expiresHeader)) > Date.now()) return await response.blob();
    await cache.delete(url);
  } catch {
    // 缓存不可用时继续正常请求原图。
  }
}

export async function rememberOriginalPhoto(cache: Cache, url: string, blob: Blob, headers: Headers) {
  const policy = headers.get("Cache-Control") ?? "";
  const maxAge = Number(/\bmax-age=(\d+)/i.exec(policy)?.[1] ?? 0);
  const age = Number(headers.get("Age") ?? 0);
  const freshFor = Math.min(maxAge, 86400) - age;
  if (blob.size > maxCacheableBytes || !(freshFor > 0) || /\b(?:no-cache|no-store|private)\b/i.test(policy)) return;

  try {
    await cache.put(url, new Response(blob, {
      headers: { "Content-Type": blob.type, [expiresHeader]: String(Date.now() + freshFor * 1000) },
    }));
    const entries = await cache.keys();
    await Promise.all(entries.slice(0, Math.max(0, entries.length - maxEntries)).map((entry) => cache.delete(entry)));
  } catch {
    // 浏览器存储配额不足不影响已经解码的原图。
  }
}
