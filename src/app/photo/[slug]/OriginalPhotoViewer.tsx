"use client";

import { useRef, useState, type CSSProperties, type MouseEvent, type PropsWithChildren } from "react";
import styles from "./OriginalPhotoViewer.module.css";

interface OriginalPhoto {
  url: string;
  alt: string;
  previewSrc?: string;
  aspectRatio: number;
}

export function OriginalPhotoViewer({ children }: PropsWithChildren) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pointerTrigger = useRef<HTMLButtonElement | null>(null);
  const [photo, setPhoto] = useState<OriginalPhoto | null>(null);
  const [status, setStatus] = useState<"loading" | "loaded" | "error">("loading");

  function openPhoto(event: MouseEvent<HTMLDivElement>) {
    const dialog = dialogRef.current;
    const target = event.target;
    if (!dialog || dialog.open || !(target instanceof Element)) return;

    const button = target.closest<HTMLButtonElement>("button[data-original-photo]");
    const url = button?.dataset.originalPhoto;
    if (!button || !url) return;

    const thumbnail = button.querySelector("img");
    const fromPointer = event.detail > 0 ||
      ("pointerType" in event.nativeEvent && Boolean(event.nativeEvent.pointerType));
    pointerTrigger.current = fromPointer ? button : null;
    if (!fromPointer) button.focus({ preventScroll: true });

    setStatus("loading");
    setPhoto({
      url,
      alt: thumbnail?.alt ?? "原图",
      previewSrc: thumbnail?.complete && thumbnail.naturalWidth ? thumbnail.currentSrc : undefined,
      aspectRatio: thumbnail?.width && thumbnail.height ? thumbnail.width / thumbnail.height : 1.5,
    });
    dialog.removeAttribute("data-closing");
    dialog.showModal();
  }

  function closePhoto() {
    const dialog = dialogRef.current;
    if (!dialog?.open || dialog.hasAttribute("data-closing")) return;

    dialog.setAttribute("data-closing", "");
    const animations = dialog.getAnimations?.() ?? [];
    void Promise.allSettled(animations.map(({ finished }) => finished)).then(() => {
      dialog.close();
    });
  }

  return (
    <>
      <div className="w-full space-y-4 xl:w-2/3" onClick={openPhoto}>
        {children}
      </div>

      <dialog
        ref={dialogRef}
        aria-label="原图预览"
        aria-busy={photo !== null && status === "loading"}
        lang="zh-CN"
        className={styles.viewer}
        onClick={(event) => {
          if (event.target === event.currentTarget) closePhoto();
        }}
        onCancel={(event) => {
          event.preventDefault();
          closePhoto();
        }}
        onClose={(event) => {
          if (event.currentTarget.open) return;
          const trigger = pointerTrigger.current;
          if (trigger && document.activeElement === trigger) trigger.blur();
          pointerTrigger.current = null;
          setPhoto(null);
        }}
      >
        {photo ? (
          <>
            {/* 直接使用相册记录里的原文件地址。 */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={photo.url}
              alt={photo.alt}
              decoding="async"
              className={styles.image}
              data-loaded={status === "loaded" ? "" : undefined}
              onLoad={() => setStatus("loaded")}
              onError={() => setStatus("error")}
            />
            {status === "loading" ? (
              <div
                aria-hidden="true"
                className={styles.interference}
                style={{
                  "--photo-ratio": photo.aspectRatio,
                  backgroundImage: photo.previewSrc ? `url("${photo.previewSrc}")` : undefined,
                } as CSSProperties}
              >
                <span className={styles.scanline} />
              </div>
            ) : null}
            {status === "error" ? (
              <p role="status" className={styles.status}>原图加载失败</p>
            ) : null}
          </>
        ) : null}
      </dialog>
    </>
  );
}
