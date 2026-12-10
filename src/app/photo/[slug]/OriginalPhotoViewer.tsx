"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type PropsWithChildren,
} from "react";
import { openOriginalPhotoCache, readOriginalPhoto, rememberOriginalPhoto } from "./original-photo-cache";
import styles from "./OriginalPhotoViewer.module.css";

interface OriginalPhoto {
  url: string;
  alt: string;
  previewSrc?: string;
  aspectRatio: number;
}

interface OriginalPhotoSource {
  url: string;
  fromCache: boolean;
  onDecoded?: () => void;
  discard?: () => void;
}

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
  const pointerTrigger = useRef<HTMLButtonElement | null>(null);
  const [photo, setPhoto] = useState<OriginalPhoto | null>(null);
  const [source, setSource] = useState<OriginalPhotoSource | null>(null);
  const [status, setStatus] = useState<"loading" | "loaded" | "error">("loading");
  const [showLoadingFeedback, setShowLoadingFeedback] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !photo) return;

    const controller = new AbortController();
    const canUpdate = () => !controller.signal.aborted && dialog.open && !dialog.hasAttribute("data-closing");
    let objectUrl: string | undefined;

    async function loadOriginal(url: string) {
      const cache = await openOriginalPhotoCache(url);
      const cached = cache && await readOriginalPhoto(cache, url);
      if (!canUpdate()) return;
      if (cache && cached) {
        objectUrl = URL.createObjectURL(cached);
        setSource({ url: objectUrl, fromCache: true, discard: () => { void cache.delete(url).catch(() => {}); } });
        return;
      }

      setShowLoadingFeedback(true);
      if (!cache) {
        setSource({ url, fromCache: false });
        return;
      }

      const response = await fetch(url, { signal: controller.signal });
      if (!response.ok) throw new Error("原图请求失败");
      const blob = await response.blob();
      if (!canUpdate()) return;
      objectUrl = URL.createObjectURL(blob);
      setSource({
        url: objectUrl,
        fromCache: false,
        onDecoded: () => { void rememberOriginalPhoto(cache, url, blob, response.headers); },
      });
    }

    void loadOriginal(photo.url).catch(() => {
      if (canUpdate()) setStatus("error");
    });

    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [photo]);

  useEffect(() => {
    const dialog = dialogRef.current;
    const image = originalRef.current;
    if (!dialog || !image || !photo || !source) return;

    let active = true;

    function finish(nextStatus: "loaded" | "error") {
      if (!active || !dialog?.open || dialog.hasAttribute("data-closing")) return;
      if (nextStatus === "error" && source?.fromCache && photo) {
        source.discard?.();
        setShowLoadingFeedback(true);
        setSource({ url: photo.url, fromCache: false });
        return;
      }
      if (nextStatus === "loaded") source?.onDecoded?.();
      setStatus(nextStatus);
    }

    void image.decode().then(() => finish("loaded"), () => finish("error"));

    return () => {
      active = false;
    };
  }, [photo, source]);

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
    setSource(null);
    setPhoto({
      url,
      alt: thumbnail?.alt ?? "原图",
      previewSrc: thumbnail?.complete && thumbnail.naturalWidth ? thumbnail.currentSrc : undefined,
      aspectRatio: width && height ? width / height : 1.5,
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
          setSource(null);
        }}
      >
        {photo && status !== "error" ? (
          <div
            className={styles.photoFrame}
            data-ready={status === "loaded" ? "" : undefined}
            data-cache-hit={source?.fromCache ? "" : undefined}
            style={{ "--photo-ratio": photo.aspectRatio } as CSSProperties}
          >
            <div
              aria-hidden="true"
              className={styles.interference}
              style={photo.previewSrc ? { backgroundImage: `url("${photo.previewSrc}")` } : undefined}
            >
              {showLoadingFeedback ? (
                <div className={styles.feedback}>
                  {photo.previewSrc ? <LiquidRefraction src={photo.previewSrc} /> : null}
                </div>
              ) : null}
            </div>
            {source ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                ref={originalRef}
                src={source.url}
                alt={photo.alt}
                decoding="async"
                className={styles.image}
                data-loaded={status === "loaded" ? "" : undefined}
              />
            ) : null}
            {status === "loading" && showLoadingFeedback ? (
              <p role="status" lang="en" className={styles.loadingLabel}>
                loading
                <span className={styles.loadingDots} aria-hidden="true">...</span>
              </p>
            ) : null}
          </div>
        ) : null}
        {photo && status === "error" ? (
          <p role="status" className={styles.status}>原图加载失败</p>
        ) : null}
      </dialog>
    </>
  );
}
