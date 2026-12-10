import type { Metadata } from "next";
import localFont from "next/font/local";
import Script from "next/script";
import { Suspense } from "react";
import { Navbar } from "@/components/Navbar";
import { WeChatGuide } from "@/components/WeChatGuide";
import CustomCursor from "@/components/CustomCursor";
import Footer from "@/components/Footer";
import { NProgressBar } from "@/components/NProgressBar";
import "./globals.css";
import { Analytics } from "@vercel/analytics/next";

// 添加本地NeueMachina字体作为默认英文字体
const neueMachina = localFont({
  src: [
    {
      path: "../../public/fonts/NeueMachina/PPNeueMachina-PlainRegular.woff2",
      weight: "400",
      style: "normal",
    },
  ],
  variable: "--font-neue-machina",
});

// 添加本地SmileySans得意黑字体
const smileySans = localFont({
  src: [
    {
      path: "../../public/fonts/SmileySans/SmileySans-Oblique.ttf.woff2",
      weight: "400",
      style: "normal",
    },
  ],
  variable: "--font-smiley-sans",
  preload: false,
});

export const metadata: Metadata = {
  title: "Galaxy Park",
  description: "LinYao's WebSite",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const analyticsEnabled = process.env.NODE_ENV === "production" && process.env.ENABLE_SITE_ANALYTICS === "1";

  // 浏览器扩展可能在 React 接管页面之前给根节点写入属性。
  return (
    <html
      lang="en"
      className={`${smileySans.variable} ${neueMachina.variable} antialiased`}
      suppressHydrationWarning
    >
      <head>
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no"
        />
      </head>
      <body>
        {analyticsEnabled ? (
          <>
            <Analytics />
            <Script id="microsoft-clarity" strategy="afterInteractive">
              {`
                (function(c,l,a,r,i,t,y){
                  c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
                  t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
                  y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
                })(window, document, "clarity", "script", "wegwvydhyy");
              `}
            </Script>
          </>
        ) : null}
        <Suspense fallback={null}>
          <NProgressBar />
        </Suspense>
        <Navbar />
        <WeChatGuide />

        <main className="px-6 pt-20 pb-10 text-cream xl:px-10">
          <div className="max-w-md mx-auto mt-5 xl:max-w-7xl">
            {children}
            <div className="block xl:hidden">
              <Footer />
            </div>
          </div>
        </main>

        <CustomCursor />
      </body>
    </html>
  );
}
