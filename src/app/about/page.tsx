import { ResponsiveImage } from "@/components/ResponsiveImage";
import { getWebImages } from "@/core/images";

/** 读取关于页照片规格并渲染主页介绍。 */
export default async function AboutRoute() {
  const src = "/content/AboutMe.JPG";
  const images = await getWebImages();
  return (
    <div className="p-6 xl:p-8" style={{ backgroundColor: "var(--glxp-beige)", color: "var(--glxp-black)" }}>
      <h1 style={{ fontSize: "2rem", fontWeight: "bold", marginBottom: "1.5rem", color: "var(--glxp-yellow)" }}>About Me</h1>
      <div>
        <p style={{ marginBottom: "1rem", lineHeight: "1.5" }}>
          Welcome to my website.
        </p>
        <p style={{ marginBottom: "1rem", lineHeight: "1.5" }}>
          I am an IT engineer with a background in both software and hardware development.
        </p>
        <p style={{ marginBottom: "1rem", lineHeight: "1.5" }}>
          Beyond my professional work, I wander the streets with a camera. Street photography gives me a reason to step outside, to slow down, and to observe the world as it unfolds in ordinary moments. I am also deeply interested in fashion design, architectural design, philosophy, and subcultures—fields that continuously shape the way I think, create, and see.
        </p>
        <p style={{ marginBottom: "1rem", lineHeight: "1.5" }}>
          Here, I share my photographic work, technical writings, and pieces of music I love. I hope these fragments of technology and art may resonate with you.
        </p>
      </div>
      <div style={{ display: "flex", justifyContent: "center", marginTop: "2rem" }}>
        <div style={{ position: "relative", width: "300px", height: "400px" }}>
          <ResponsiveImage
            src={src}
            image={images[src]}
            alt="About Me"
            sizes="(min-width: 400px) 300px, calc(100vw - 96px)"
            className="h-full w-full object-contain"
          />
        </div>
      </div>
    </div>
  );
}
