"use client";

import { useEffect } from "react";

const CURSOR_OFFSET = 12.5;

export default function CustomCursor() {
  useEffect(() => {
    const query = window.matchMedia("(min-width: 1280px) and (pointer: fine)");
    const root = document.documentElement;
    const cursor = document.createElement("div");
    cursor.className = "cursor-dot";
    cursor.setAttribute("aria-hidden", "true");
    let frame: number | undefined;
    let x = 0;
    let y = 0;

    function syncCursorLayer() {
      // 原生模态弹窗在浏览器顶层，同一个光标需要进入弹窗才能显示。
      const dialogs = document.querySelectorAll("dialog:modal");
      const host = dialogs[dialogs.length - 1] ?? document.body;
      if (cursor.parentElement !== host) host.append(cursor);
    }

    const observer = new MutationObserver((changes) => {
      if (!cursor.isConnected || changes.some((change) =>
        change.type === "attributes" && change.target instanceof HTMLDialogElement)) {
        syncCursorLayer();
      }
    });

    function move(event: MouseEvent) {
      x = event.clientX;
      y = event.clientY;
      if (frame !== undefined) return;

      frame = window.requestAnimationFrame(() => {
        frame = undefined;
        cursor.style.transform = `translate3d(${x - CURSOR_OFFSET}px, ${y - CURSOR_OFFSET}px, 0)`;
        if (!root.hasAttribute("data-custom-cursor")) {
          cursor.style.opacity = "1";
          root.dataset.customCursor = "";
        }
      });
    }

    function hide() {
      if (frame !== undefined) window.cancelAnimationFrame(frame);
      frame = undefined;
      cursor.style.opacity = "0";
      delete root.dataset.customCursor;
    }

    function detach() {
      observer.disconnect();
      document.removeEventListener("mousemove", move);
      document.removeEventListener("mouseleave", hide);
      hide();
      cursor.remove();
    }

    function updateListeners() {
      if (query.matches) {
        syncCursorLayer();
        observer.observe(document.body, { subtree: true, childList: true, attributeFilter: ["open"] });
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

  return null;
}
