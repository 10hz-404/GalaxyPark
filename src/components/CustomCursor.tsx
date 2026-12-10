"use client";

import { useEffect, useRef } from "react";

const CURSOR_OFFSET = 12.5;

export default function CustomCursor() {
  const cursorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const cursor = cursorRef.current;
    if (!cursor) return;

    const query = window.matchMedia("(min-width: 1280px) and (pointer: fine)");
    const root = document.documentElement;
    let frame: number | undefined;
    let x = 0;
    let y = 0;

    function move(event: MouseEvent) {
      x = event.clientX;
      y = event.clientY;
      if (frame !== undefined) return;

      frame = window.requestAnimationFrame(() => {
        frame = undefined;
        cursor!.style.transform = `translate3d(${x - CURSOR_OFFSET}px, ${y - CURSOR_OFFSET}px, 0)`;
        cursor!.style.opacity = "1";
        root.dataset.customCursor = "";
      });
    }

    function hide() {
      if (frame !== undefined) window.cancelAnimationFrame(frame);
      frame = undefined;
      cursor!.style.opacity = "0";
      delete root.dataset.customCursor;
    }

    function detach() {
      document.removeEventListener("mousemove", move);
      document.removeEventListener("mouseleave", hide);
      hide();
    }

    function updateListeners() {
      if (query.matches) {
        document.addEventListener("mousemove", move, { passive: true });
        document.addEventListener("mouseleave", hide);
      } else {
        detach();
      }
    }

    updateListeners();
    query.addEventListener("change", updateListeners);
    return () => {
      query.removeEventListener("change", updateListeners);
      detach();
    };
  }, []);

  return <div ref={cursorRef} aria-hidden="true" className="cursor-dot" />;
}
