import Shiki from "@shikijs/markdown-it";
import anchor from "markdown-it-anchor";
import TOC from "markdown-it-table-of-contents";
import Markdown from "unplugin-react-markdown/webpack";
import { slugify } from "./slugify.js";

/** 将代码块语言传给 Shiki 的渲染属性。 */
function parseMetaString(_metaString, _code, lang) {
  return { dataLanguage: lang };
}

/** 为项目文章配置标题锚点、目录和代码高亮。 */
async function setupMarkdown(md) {
  md.use(anchor, {
    slugify,
    permalink: anchor.permalink.linkInsideHeader({
      symbol: "#",
      renderAttrs: /** 对读屏软件隐藏装饰性的井号。 */ () => ({ "aria-hidden": "true" }),
    }),
  });

  md.use(TOC, {
    includeLevel: [1, 2, 3, 4],
    slugify,
    containerHeaderHtml:
      '<div class="table-of-contents-anchor"><span class="icon-[ri--menu-2-fill]"></span></div>',
  });

  md.use(
    await Shiki({
      themes: { light: "vitesse-dark", dark: "vitesse-dark" },
      theme: { colorReplacements: { "#2e3440ff": "#282a2d" } },
      parseMetaString,
    }),
  );
}

/** 为 Next.js 的 Webpack 构建创建 Markdown 转 React 插件。 */
export function createMarkdownPlugin() {
  return Markdown({
    markdownItOptions: { breaks: true, xhtmlOut: true },
    markdownItSetup: setupMarkdown,
  });
}
