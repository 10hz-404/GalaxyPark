import Script from "next/script";
import { Analytics } from "@vercel/analytics/next";

/** 仅在启用了站点统计的生产构建中加载 Vercel Web Analytics 和 Clarity。 */
export function SiteAnalytics() {
  const enabled = process.env.NODE_ENV === "production" && process.env.ENABLE_SITE_ANALYTICS === "1";
  if (!enabled) return null;

  return (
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
  );
}
