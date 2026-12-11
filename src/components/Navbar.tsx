"use client";

import Link from "next/link";
import Image from "next/image";
import { useState, useEffect } from "react";
import { FullscreenMenu } from "./FullscreenMenu";
import { MenuIcon } from "../assets/icons/menu";

/** 展示固定导航并控制全屏菜单与返回顶部入口。 */
export function Navbar() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [showReturnToTop, setShowReturnToTop] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(/** 订阅滚动并同步导航的背景和返回顶部状态。 */ () => {
    let lastScrollY = window.scrollY;
    let showTop = false;
    let scrolled = lastScrollY > 10;

    /** 根据滚动位置和方向更新导航状态。 */
    const handleScroll = () => {
      const currentY = window.scrollY;
      const nextShowTop = currentY > 500 && currentY < lastScrollY;
      const nextScrolled = currentY > 10;
      lastScrollY = currentY;

      if (nextShowTop !== showTop) {
        showTop = nextShowTop;
        setShowReturnToTop(showTop);
      }
      if (nextScrolled !== scrolled) {
        scrolled = nextScrolled;
        setIsScrolled(scrolled);
      }
    };

    const frame = requestAnimationFrame(/** 下一帧同步初次挂载时的滚动状态。 */ () => setIsScrolled(scrolled));
    window.addEventListener("scroll", handleScroll, { passive: true });
    return /** 清除延时更新和滚动监听。 */ () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", handleScroll);
    };
  }, []);
  /** 平滑滚动到当前页面顶部。 */
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <>
      <nav
        className={`nav-bar fixed pt-3 left-0 right-0 z-50 transition-all duration-300`}
      >
        <div
          className={`absolute top-0 left-0 right-0 -z-10 transition-all duration-300 ${
            isScrolled
              ? "bg-black/30 backdrop-blur-md bottom-1 xl:hidden"
              : "bg-transparent bottom-0"
          }`}
        />
        <div className="mx-auto px-7 sm:px-7 lg:px-20">
          <div className="flex items-center justify-between h-20">
            {/* Logo / Return to Top Container */}
            <div className="relative w-[144px] h-[48px] flex items-center">
              {/* Logo - Shows when NOT scrolling up */}
              <div
                className={`absolute inset-0 flex items-center transition-all duration-500 transform ${
                  showReturnToTop ? "-translate-y-4 opacity-0 pointer-events-none" : "translate-y-0 opacity-100"
                }`}
              >
                <Link href="/" prefetch={false} tabIndex={showReturnToTop ? -1 : undefined}>
                  <div className="flex-shrink-0 cursor-pointer">
                    <Image
                      src="/logo.svg"
                      alt="Galaxy Park Logo"
                      width={144}
                      height={48}
                      className="w-auto h-10 xl:h-12"
                    />
                  </div>
                </Link>
              </div>

              {/* Return to Top Text - Shows when scrolling up */}
              <button
                type="button"
                tabIndex={showReturnToTop ? undefined : -1}
                onClick={scrollToTop}
                className={`absolute inset-0 flex items-center justify-start transition-all duration-500 transform ${
                  showReturnToTop ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0 pointer-events-none"
                }`}
              >
                <span className="text-[var(--glxp-beige)] text-lg font-medium whitespace-nowrap">
                  Return to top
                </span>
              </button>
            </div>

            {/* Menu Button */}
            <button
              type="button"
              aria-label="打开菜单"
              onClick={/** 切换全屏导航的展开状态。 */ () => setIsMenuOpen(/** 基于上次状态决定新的菜单状态。 */ (open) => !open)}
              className="z-50 inline-flex items-center justify-center p-2 rounded-md clickable"
              aria-expanded={isMenuOpen ? "true" : "false"}
            >
              <MenuIcon
                    fill="var(--glxp-beige)"
                    className="w-8 h-8 xl:hidden"
                  />
                 <span className="hidden xl:block clickable text-[var(--glxp-beige)] text-lg font-medium">
                    MENU
                  </span>
            </button>
          </div>
        </div>
      </nav>

      {/* 引入全屏菜单组件 */}
      <FullscreenMenu isOpen={isMenuOpen} onClose={/** 关闭全屏导航。 */ () => setIsMenuOpen(false)} />
    </>
  );
}
