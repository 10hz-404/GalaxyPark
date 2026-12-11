const form = document.querySelector("#editor");
const picker = document.querySelector("#files");
const dropzone = document.querySelector("#add-files");
const list = document.querySelector("#photo-list");
const count = document.querySelector("#count");
const generate = document.querySelector("#generate");
const status = document.querySelector("#status");
const outputs = document.querySelector("#outputs");
const date = document.querySelector("#date");
const photos = [];
const maxPhotoBytes = 100 * 1024 * 1024;
let dragged;
let saving = false;

/** 将编辑器默认日期设为用户本地的今天。 */
function setDefaultDate() {
  const now = new Date();
  date.value = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

/** 更新编辑器状态并清理上次生成的输出路径。 */
function showStatus(message, error = false) {
  status.textContent = message;
  status.toggleAttribute("data-error", error);
  outputs.hidden = true;
  outputs.replaceChildren();
}

/** 移动指定照片并使列表顺序与实际写入顺序一致。 */
function movePhoto(from, to) {
  if (from === to || to < 0 || to >= photos.length) return;
  const [photo] = photos.splice(from, 1);
  photos.splice(to, 0, photo);
  renderPhotos();
}

/** 按当前草稿重建预览列表，同步表单状态与排序操作。 */
function renderPhotos() {
  count.textContent = photos.length ? `${photos.length} 张` : "";
  generate.disabled = saving || photos.length === 0;
  dropzone.disabled = saving;

  list.replaceChildren(...photos.map(/** 创建一张可拖拽照片及其键盘可操作的排序按钮。 */ (photo, index) => {
    const item = document.createElement("li");
    item.className = "photo";
    item.draggable = !saving;
    item.innerHTML = '<img alt="" draggable="false" decoding="async"><div class="photo-info"><span class="photo-name"></span><div class="photo-actions"></div></div>';
    item.querySelector("img").src = photo.preview;
    const name = item.querySelector(".photo-name");
    name.textContent = `${index + 1} · ${photo.file.name}`;
    name.title = photo.file.name;
    const actions = [
      { label: "前移", disabled: index === 0, run: /** 将当前照片向封面方向移动一位。 */ () => movePhoto(index, index - 1) },
      { label: "后移", disabled: index === photos.length - 1, run: /** 将当前照片向列表末尾移动一位。 */ () => movePhoto(index, index + 1) },
      { label: "移除", run: /** 移除当前照片并释放其本地预览 URL。 */ () => {
        photos.splice(index, 1);
        URL.revokeObjectURL(photo.preview);
        renderPhotos();
      } },
    ];
    for (const { label, disabled, run } of actions) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = label;
      button.setAttribute("aria-label", `${label}第 ${index + 1} 张图片`);
      button.disabled = saving || Boolean(disabled);
      button.addEventListener("click", run);
      item.querySelector(".photo-actions").append(button);
    }
    item.addEventListener("dragstart", /** 开始拖拽时记录当前照片的索引。 */ (event) => {
      if (saving) return;
      dragged = index;
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("text/plain", String(index));
    });
    item.addEventListener("dragover", /** 标记可接收照片的拖放目标。 */ (event) => {
      if (dragged === undefined || dragged === index) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
      item.setAttribute("data-drop", "");
    });
    item.addEventListener("dragleave", /** 离开整个照片条目后清除拖放提示。 */ (event) => {
      if (!item.contains(event.relatedTarget)) item.removeAttribute("data-drop");
    });
    item.addEventListener("drop", /** 将当前拖拽照片移入目标位置。 */ (event) => {
      item.removeAttribute("data-drop");
      if (dragged === undefined) return;
      event.preventDefault();
      const from = dragged;
      dragged = undefined;
      movePhoto(from, index);
    });
    item.addEventListener("dragend", /** 结束拖拽时清理全列表的临时状态。 */ () => {
      dragged = undefined;
      list.querySelectorAll("[data-drop]").forEach(/** 清除尚未撤销的放置提示。 */ (target) => target.removeAttribute("data-drop"));
    });
    return item;
  }));
}

/** 校验照片文件并加入本地预览列表。 */
function addFiles(files) {
  if (saving) return;
  const rejected = [];
  for (const file of files) {
    if (!/\.(?:jpe?g|png|webp|gif|avif)$/i.test(file.name) || !file.size || file.size > maxPhotoBytes) {
      rejected.push(file.name);
    } else {
      photos.push({ file, preview: URL.createObjectURL(file) });
    }
  }
  showStatus(rejected.length ? `以下文件未添加，格式不支持、文件为空或超过 100 MiB：${rejected.join("、")}` : "", rejected.length > 0);
  renderPhotos();
}

/** 调用编辑器 API 并将响应错误转换为用户可读的信息。 */
async function request(route, options) {
  const response = await fetch(route, options);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error);
  return data;
}

dropzone.addEventListener("click", /** 打开浏览器原生文件选择器。 */ () => picker.click());
picker.addEventListener("change", /** 添加本次选中的照片并允许再次选择同一批文件。 */ () => {
  addFiles(picker.files);
  picker.value = "";
});
for (const event of ["dragover", "dragleave", "drop"]) {
  dropzone.addEventListener(event, /** 在添加区域接收文件拖放和界面反馈。 */ (input) => {
    if (!input.dataTransfer.types.includes("Files")) return;
    input.preventDefault();
    dropzone.classList.toggle("drag-over", event === "dragover" && !saving);
    if (event === "drop") addFiles(input.dataTransfer.files);
  });
}
// 防止图册之外的文件拖放让浏览器离开编辑页。
for (const event of ["dragover", "drop"]) {
  document.addEventListener(event, /** 在文档范围阻止浏览器直接打开拖入的图片。 */ (input) => {
    if (input.dataTransfer.types.includes("Files")) input.preventDefault();
  });
}

form.addEventListener("submit", /** 创建草稿并逐张上传，发布相册后显示生成路径。 */ async (event) => {
  event.preventDefault();
  if (saving || !photos.length) return;
  const details = Object.fromEntries(new FormData(form));
  saving = true;
  form.querySelectorAll("input, textarea").forEach(/** 写入前禁用字段以保持草稿输入一致。 */ (field) => { field.disabled = true; });
  renderPhotos();
  showStatus("正在准备生成组图…");
  let draft;
  try {
    const { token } = await request("/api/drafts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...details, total: photos.length }),
    });
    draft = `/api/drafts/${token}`;
    for (const [index, { file }] of photos.entries()) {
      showStatus(`正在写入图片 ${index + 1} / ${photos.length}…`);
      await request(`${draft}/photos/${index}`, { method: "PUT", body: file });
    }
    const result = await request(`${draft}/finish`, { method: "POST" });
    showStatus("组图已生成。");
    for (const value of [result.imagesPath, result.albumPath, `站点路径 /photo/${result.slug}`]) {
      const item = document.createElement("li");
      item.textContent = value;
      outputs.append(item);
    }
    outputs.hidden = false;
    photos.splice(0).forEach(/** 生成成功后释放已清空草稿的预览 URL。 */ ({ preview }) => URL.revokeObjectURL(preview));
    form.reset();
    setDefaultDate();
  } catch (error) {
    if (draft) void request(draft, { method: "DELETE" }).catch(/** 发送草稿清理请求，保留原先需要显示的上传错误。 */ () => {});
    showStatus(error.message || "组图生成失败，请重试。", true);
  } finally {
    saving = false;
    form.querySelectorAll("input, textarea").forEach(/** 写入完成后恢复字段操作。 */ (field) => { field.disabled = false; });
    renderPhotos();
  }
});

setDefaultDate();
renderPhotos();
