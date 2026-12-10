"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type MouseEvent, type PropsWithChildren } from "react";
import styles from "./WrapperPost.module.css";
import "@/app/markdown.css";

interface PreviewImage {
  src: string;
  alt: string;
}

function scrollToHash() {
  if (!location.hash) return;

  let id: string;
  try {
    id = decodeURIComponent(location.hash.slice(1));
  } catch {
    return;
  }

  document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
}

export function WrapperPost({ children }: PropsWithChildren) {
  const router = useRouter();
  const [preview, setPreview] = useState<PreviewImage | null>(null);

  useEffect(() => {
    const frame = window.requestAnimationFrame(scrollToHash);
    window.addEventListener("hashchange", scrollToHash);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", scrollToHash);
    };
  }, []);

  function handleClick(event: MouseEvent<HTMLElement>) {
    const target = event.target;
    if (!(target instanceof Element)) return;
    if (event.defaultPrevented || event.button !== 0 || event.metaKey ||
        event.ctrlKey || event.shiftKey || event.altKey) return;

    if (target instanceof HTMLImageElement && !target.matches(".no-preview, .no-img")) {
      setPreview({ src: target.currentSrc || target.src, alt: target.alt });
    }

    const link = target.closest("a");
    if (!link || (link.target && link.target !== "_self") || link.relList.contains("external") ||
        link.hasAttribute("download") || !link.hasAttribute("href")) return;

    const { origin, pathname, search, hash } = new URL(link.href);
    if (origin !== location.origin) return;

    event.preventDefault();
    if (hash && pathname === location.pathname && search === location.search) {
      window.history.replaceState(null, "", hash);
      scrollToHash();
    } else {
      router.push(pathname + search + hash);
    }
  }

  return (
    <div className={`${styles.article} slide-enter-content`}>
      <article onClick={handleClick}>{children}</article>
      {preview ? (
        <dialog
          aria-label="图片预览"
          className={styles.preview}
          ref={(dialog) => {
            if (dialog && !dialog.open) dialog.showModal();
          }}
          onClose={() => setPreview(null)}
          onClick={(event) => {
            if (event.target === event.currentTarget) event.currentTarget.close();
          }}
        >
          <form method="dialog">
            <button type="submit" className={styles.closePreview} aria-label="关闭图片预览">
              ×
            </button>
          </form>
          {/* 复用正文中已加载的图片地址。 */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview.src} alt={preview.alt} />
        </dialog>
      ) : null}
    </div>
  );
}
