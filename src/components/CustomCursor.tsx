"use client";

import { useEffect } from "react";

const CURSOR_OFFSET = 12.5;

/** 为具备精确指针的桌面设备安装网站光标。 */
export default function CustomCursor() {
  useEffect(/** 管理自定义光标 DOM、事件监听和媒体查询。 */ () => {
    const query = window.matchMedia("(min-width: 1280px) and (pointer: fine)");
    const root = document.documentElement;
    const cursor = document.createElement("div");
    cursor.className = "cursor-dot";
    cursor.setAttribute("aria-hidden", "true");
    let frame: number | undefined;
    let x = 0;
    let y = 0;

    /** 将光标附加到当前原生模态弹窗或页面。 */
    function syncCursorLayer() {
      // 原生模态弹窗在浏览器顶层，同一个光标需要进入弹窗才能显示。
      const dialogs = document.querySelectorAll("dialog:modal");
      const host = dialogs[dialogs.length - 1] ?? document.body;
      if (cursor.parentElement !== host) host.append(cursor);
    }

    const observer = new MutationObserver(/** 在弹窗的顶层状态变化时重新安置光标。 */ (changes) => {
      if (!cursor.isConnected || changes.some(/** 识别来自弹窗属性的变化。 */ (change) =>
        change.type === "attributes" && change.target instanceof HTMLDialogElement)) {
        syncCursorLayer();
      }
    });

    /** 收集指针位置并将 DOM 更新合并到下一帧。 */
    function move(event: MouseEvent) {
      x = event.clientX;
      y = event.clientY;
      if (frame !== undefined) return;

      frame = window.requestAnimationFrame(/** 应用最后一次收到的指针坐标。 */ () => {
        frame = undefined;
        cursor.style.transform = `translate3d(${x - CURSOR_OFFSET}px, ${y - CURSOR_OFFSET}px, 0)`;
        if (!root.hasAttribute("data-custom-cursor")) {
          cursor.style.opacity = "1";
          root.dataset.customCursor = "";
        }
      });
    }

    /** 隐藏自定义光标并恢复系统光标。 */
    function hide() {
      if (frame !== undefined) window.cancelAnimationFrame(frame);
      frame = undefined;
      cursor.style.opacity = "0";
      delete root.dataset.customCursor;
    }

    /** 解除当前媒体条件下注册的监听并移除光标。 */
    function detach() {
      observer.disconnect();
      document.removeEventListener("mousemove", move);
      document.removeEventListener("mouseleave", hide);
      hide();
      cursor.remove();
    }

    /** 根据屏幕与指针条件启用或停止自定义光标。 */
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
    return /** 组件卸载时清除监听和光标节点。 */ () => {
      query.removeEventListener("change", updateListeners);
      detach();
    };
  }, []);

  return null;
}
