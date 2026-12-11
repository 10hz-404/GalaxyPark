"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import NProgress from "nprogress";

// 配置 NProgress
NProgress.configure({
  showSpinner: false, // 隐藏右上角的 spinner
  minimum: 0.1, // 最小进度值
  speed: 300, // 动画速度
  trickleSpeed: 100, // 自动递增速度
});

/** 在客户端内部路由跳转期间管理顶部进度条。 */
export function NProgressBar() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(/** 在路由或查询参数更新后结束进度条。 */ () => {
    // 路由变化时停止进度条
    NProgress.done();
  }, [pathname, searchParams]);

  useEffect(/** 监听可触发页面跳转的链接和浏览器历史事件。 */ () => {
    // 监听所有链接点击，启动进度条
    /** 为需要页面跳转的同站链接启动进度条。 */
    const handleClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      const anchor = target.closest("a");

      if (!anchor) return;

      const href = anchor.getAttribute("href");

      // 只处理内部链接
      if (
        href &&
        href.startsWith("/") &&
        !href.startsWith("//") &&
        !anchor.hasAttribute("download") &&
        anchor.getAttribute("target") !== "_blank"
      ) {
        // 如果是当前页面的锚点链接，不显示进度条
        if (href.startsWith("#") || href === pathname) return;

        NProgress.start();
      }
    };

    // 监听浏览器前进/后退
    /** 在前进和后退时立即提示页面切换。 */
    const handlePopState = () => {
      NProgress.start();
    };

    document.addEventListener("click", handleClick);
    window.addEventListener("popstate", handlePopState);

    return /** 在路由变化或卸载时撤销本轮事件监听。 */ () => {
      document.removeEventListener("click", handleClick);
      window.removeEventListener("popstate", handlePopState);
    };
  }, [pathname]);

  return null;
}
