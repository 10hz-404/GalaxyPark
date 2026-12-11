"use client";

import { useSyncExternalStore } from "react";

/** 提供稳定的空订阅，浏览器身份在当前页面会话中固定。 */
const subscribe = () => /** 固定快照无需释放浏览器监听。 */ () => {};

/** 判断访问者是否使用微信桌面内置浏览器。 */
function isDesktopWeChat() {
  const ua = navigator.userAgent;
  const isMobile = /android|webos|iphone|ipad|ipod|blackberry|iemobile|opera mini/i.test(ua);
  return /micromessenger/i.test(ua) && !isMobile;
}

/** 向微信桌面端用户展示用外部浏览器打开的提示。 */
export function WeChatGuide() {
  const isWeChat = useSyncExternalStore(subscribe, isDesktopWeChat, /** 静态渲染时不读取浏览器环境。 */ () => false);
  if (!isWeChat) return null;

  return (
    <div className="fixed inset-0 z-[9990] flex flex-col items-end px-6 pt-4 bg-black/90 backdrop-blur-sm">
      {/* 箭头指向右上角 */}
      <div className="mr-[20px] -mt-[10px] animate-bounce">
        <svg
          width="60"
          height="60"
          viewBox="0 0 60 60"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="text-white transform rotate-45"
        >
          <path
            d="M30 5L30 55M30 5L5 30M30 5L55 30"
            stroke="currentColor"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      <div className="mt-4 text-right text-white">
        <p className="text-xl font-bold mb-2">请点击右上角</p>
        <p className="text-lg opacity-80">选择“在浏览器打开”</p>
        <p className="text-sm opacity-60 mt-2">以获得最佳浏览体验</p>
      </div>
    </div>
  );
}
