"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type MouseEvent, type PropsWithChildren } from "react";
import styles from "./WrapperPost.module.css";
import "@/app/markdown.css";

interface PreviewImage {
  src: string;
  alt: string;
}

/** 解码当前地址锚点并滚动到正文对应标题。 */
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

/** 为 Markdown 正文提供站内导航、标题锚点和图片预览。 */
export function WrapperPost({ children }: PropsWithChildren) {
  const router = useRouter();
  const [preview, setPreview] = useState<PreviewImage | null>(null);

  useEffect(/** 在首次渲染和地址锚点变化时定位文章内容。 */ () => {
    const frame = window.requestAnimationFrame(scrollToHash);
    window.addEventListener("hashchange", scrollToHash);
    return /** 卸载文章时取消初始定位和地址监听。 */ () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", scrollToHash);
    };
  }, []);

  /** 分发正文点击并保留浏览器默认的修饰键操作。 */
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
          ref={/** 在原生预览弹窗挂载时打开模态层。 */ (dialog) => {
            if (dialog && !dialog.open) dialog.showModal();
          }}
          onClose={/** 弹窗关闭后释放当前预览状态。 */ () => setPreview(null)}
          onClick={/** 点击图片外部时关闭正文预览。 */ (event) => {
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
