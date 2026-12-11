"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type PropsWithChildren,
  type SyntheticEvent,
} from "react";
import styles from "./OriginalPhotoViewer.module.css";

interface OriginalPhoto {
  url: string;
  alt: string;
  placeholder?: string;
  aspectRatio: number;
}

const slowLoadDelay = 25_000;
const closeFallbackDelay = 220;

const refractionMask = `url("data:image/svg+xml,${encodeURIComponent(`
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 220" preserveAspectRatio="none">
    <filter id="feather" filterUnits="userSpaceOnUse" x="-150" y="-80" width="1350" height="320">
      <feGaussianBlur stdDeviation="7" />
    </filter>
    <path d="M -105 99 C 18 111 106 55 222 72 S 407 68 501 35 L 353 145 C 455 135 547 88 650 106 S 862 63 1100 91"
      fill="none" stroke="white" stroke-width="52" stroke-linecap="round" stroke-linejoin="round" filter="url(#feather)" />
  </svg>
`)}")`;

function LiquidRefraction({ src }: { src: string }) {
  const distortion = `${useId()}-distortion`;

  return (
    <div className={styles.refraction}>
      <div className={styles.refractionBand} style={{ maskImage: refractionMask }}>
        <div className={styles.refractionSource}>
          <svg width="100%" height="100%" viewBox="0 0 1000 1000" preserveAspectRatio="none" focusable="false">
            <defs>
              <filter id={distortion} colorInterpolationFilters="sRGB">
                <feTurbulence type="fractalNoise" baseFrequency="0.018 0.034" numOctaves="1" seed="7" result="noise" />
                <feDisplacementMap in="SourceGraphic" in2="noise" scale="56" xChannelSelector="R" yChannelSelector="G" />
              </filter>
            </defs>
            <image href={src} width="1000" height="1000" preserveAspectRatio="none" filter={`url(#${distortion})`} />
          </svg>
        </div>
      </div>
    </div>
  );
}

export function OriginalPhotoViewer({ children }: PropsWithChildren) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const originalRef = useRef<HTMLImageElement>(null);
  const thumbnailRef = useRef<HTMLImageElement | null>(null);
  const loadedUrls = useRef(new Set<string>());
  const pointerTrigger = useRef<HTMLButtonElement | null>(null);
  const closeTimer = useRef<number | undefined>(undefined);
  const [photo, setPhoto] = useState<OriginalPhoto | null>(null);
  const [previewSrc, setPreviewSrc] = useState<string>();
  const [status, setStatus] = useState<"loading" | "slow" | "loaded" | "error">("loading");
  const [showLoadingFeedback, setShowLoadingFeedback] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => () => window.clearTimeout(closeTimer.current), []);

  useEffect(() => {
    const dialog = dialogRef.current;
    const image = originalRef.current;
    if (!dialog || !image || !photo || status !== "loading") return;

    const isPending = () => originalRef.current === image && !image.complete &&
      dialog.open && !dialog.hasAttribute("data-closing");
    // 已经显示过的原图复开时先保留静态预览，避免缓存读取期间闪出特效。
    const frame = window.requestAnimationFrame(() => {
      if (isPending() && !loadedUrls.current.has(image.src)) setShowLoadingFeedback(true);
    });
    const slowTimer = window.setTimeout(() => {
      if (!isPending()) return;
      setShowLoadingFeedback(false);
      setStatus("slow");
    }, slowLoadDelay);

    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(slowTimer);
    };
  }, [photo, retry, status]);

  const originalSrc = photo && retry && photo.url.startsWith("/photos/")
    ? `${photo.url}${photo.url.includes("?") ? "&" : "?"}retry=${retry}`
    : photo?.url;
  const preview = previewSrc ?? photo?.placeholder;

  function finishPhoto(event: SyntheticEvent<HTMLImageElement>, result: "loaded" | "error") {
    const dialog = dialogRef.current;
    const image = event.currentTarget;
    if (image !== originalRef.current || !dialog?.open || dialog.hasAttribute("data-closing")) return;
    if (result === "loaded") {
      loadedUrls.current.add(image.src);
    } else {
      loadedUrls.current.delete(image.src);
      setShowLoadingFeedback(false);
    }
    setStatus(result);
  }

  function openPhoto(event: MouseEvent<HTMLDivElement>) {
    const dialog = dialogRef.current;
    const target = event.target;
    if (!dialog || dialog.open || !(target instanceof Element)) return;

    const button = target.closest<HTMLButtonElement>("button[data-original-photo]");
    const url = button?.dataset.originalPhoto;
    if (!button || !url) return;

    const thumbnail = button.querySelector("img");
    const width = Number(thumbnail?.getAttribute("width")) || thumbnail?.naturalWidth;
    const height = Number(thumbnail?.getAttribute("height")) || thumbnail?.naturalHeight;
    const fromPointer = event.detail > 0 ||
      ("pointerType" in event.nativeEvent && Boolean(event.nativeEvent.pointerType));
    pointerTrigger.current = fromPointer ? button : null;
    if (!fromPointer) button.focus({ preventScroll: true });

    setStatus("loading");
    setShowLoadingFeedback(false);
    setRetry(0);
    thumbnailRef.current = thumbnail;
    setPreviewSrc(thumbnail?.complete && thumbnail.naturalWidth
      ? thumbnail.currentSrc || thumbnail.src
      : undefined);
    setPhoto({
      url,
      alt: thumbnail?.alt ?? "原图",
      placeholder: button.dataset.originalPlaceholder,
      aspectRatio: width && height ? width / height : 1.5,
    });
    dialog.removeAttribute("data-closing");
    dialog.showModal();
  }

  function updatePreview(event: SyntheticEvent<HTMLDivElement>) {
    const thumbnail = thumbnailRef.current;
    const dialog = dialogRef.current;
    if (thumbnail && event.target === thumbnail && thumbnail.naturalWidth &&
      dialog?.open && !dialog.hasAttribute("data-closing")) {
      setPreviewSrc(thumbnail.currentSrc || thumbnail.src);
    }
  }

  function closePhoto() {
    const dialog = dialogRef.current;
    if (!dialog?.open || dialog.hasAttribute("data-closing")) return;

    dialog.setAttribute("data-closing", "");
    const animations = dialog.getAnimations?.() ?? [];
    if (animations.length === 0) {
      dialog.close();
      return;
    }
    const finishClose = () => {
      if (closeTimer.current !== timer) return;
      closeTimer.current = undefined;
      window.clearTimeout(timer);
      if (dialog.open) dialog.close();
    };
    const timer = window.setTimeout(finishClose, closeFallbackDelay);
    closeTimer.current = timer;
    void Promise.allSettled(animations.map(({ finished }) => finished)).then(finishClose);
  }

  return (
    <>
      <div className="w-full space-y-4 xl:w-2/3" onClick={openPhoto} onLoadCapture={updatePreview}>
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
          thumbnailRef.current = null;
          setPhoto(null);
        }}
      >
        {photo ? (
          <div
            className={styles.photoFrame}
            data-ready={status === "loaded" ? "" : undefined}
            data-loading-feedback={showLoadingFeedback ? "" : undefined}
            style={{ "--photo-ratio": photo.aspectRatio, "--loading-duration": `${slowLoadDelay}ms` } as CSSProperties}
          >
            <div
              aria-hidden="true"
              className={styles.interference}
              style={preview ? { backgroundImage: `url("${preview}")` } : undefined}
            >
              {showLoadingFeedback && previewSrc ? (
                <div className={styles.feedback}>
                  <LiquidRefraction src={previewSrc} />
                </div>
              ) : null}
            </div>
            {status !== "error" ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                key={retry}
                ref={originalRef}
                src={originalSrc}
                alt={photo.alt}
                decoding="async"
                className={styles.image}
                data-loaded={status === "loaded" ? "" : undefined}
                onLoad={(event) => finishPhoto(event, "loaded")}
                onError={(event) => finishPhoto(event, "error")}
              />
            ) : null}
            {showLoadingFeedback ? (
              <div
                className={styles.progress}
                role={status === "loading" ? "progressbar" : undefined}
                aria-label={status === "loading" ? "正在加载原图" : undefined}
              >
                <div className={styles.progressFill} />
              </div>
            ) : null}
            {status === "slow" || status === "error" ? (
              <div className={styles.status}>
                <span role="status">{status === "slow" ? "原图加载较慢" : "原图加载失败"}</span>
                <button type="button" onClick={() => {
                  setShowLoadingFeedback(false);
                  setRetry(Date.now());
                  setStatus("loading");
                }}>重试</button>
              </div>
            ) : null}
          </div>
        ) : null}
      </dialog>
    </>
  );
}
