import { remove } from "diacritics";

const rControl = /[\u0000-\u001F]/g;
const rSpecial = /[\s~`!@#$%^&*()\-_+=[\]{}|\\;:"'<>,.?/]+/g;

/** 把文章标题转换为统一的目录和标题锚点。 */
export function slugify(str) {
  return (
    remove(str)
      .replace(rControl, "")
      .replace(rSpecial, "-")
      .replace(/-{2,}/g, "-")
      .replace(/^-+|-+$/g, "")
      // 数字开头的锚点补上下划线，保持旧文章链接格式。
      .replace(/^(\d)/, "_$1")
      .toLowerCase()
  );
}
