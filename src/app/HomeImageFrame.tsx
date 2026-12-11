"use client";

import { useEffect, useRef, type PropsWithChildren } from "react";

/** 固定移动端首页的初始高度，仅在窗口宽度改变时重新适配。 */
export function HomeImageFrame({ children }: PropsWithChildren) {
  const frameRef = useRef<HTMLDivElement>(null);

  useEffect(/** 将视口高度转换为像素，隔离移动浏览器工具栏引起的高度变化。 */ () => {
    const mobile = window.matchMedia("(max-width: 1279.98px)");
    let previousWidth = 0;

    /** 按真实布局宽度决定是否重算，滚动引起的纯高度变化直接忽略。 */
    function updateHeight() {
      const frame = frameRef.current;
      if (!frame) return;
      if (!mobile.matches) {
        frame.style.removeProperty("--home-viewport-height");
        previousWidth = 0;
        return;
      }

      const width = document.documentElement.clientWidth;
      if (width === previousWidth) return;
      frame.style.removeProperty("--home-viewport-height");
      const height = frame.getBoundingClientRect().height;
      if (height <= 0) return;
      frame.style.setProperty("--home-viewport-height", `${height}px`);
      previousWidth = width;
    }

    updateHeight();
    window.addEventListener("resize", updateHeight, { passive: true });
    return /** 卸载首页时撤销尺寸监听。 */ () => window.removeEventListener("resize", updateHeight);
  }, []);

  return (
    <div
      ref={frameRef}
      className="w-full min-h-[var(--home-viewport-height,100svh)] flex flex-col items-center justify-center xl:min-h-screen"
    >
      {children}
    </div>
  );
}
