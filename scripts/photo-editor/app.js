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

function setDefaultDate() {
  const now = new Date();
  date.value = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function showStatus(message, error = false) {
  status.textContent = message;
  status.toggleAttribute("data-error", error);
  outputs.hidden = true;
  outputs.replaceChildren();
}

function movePhoto(from, to) {
  if (from === to || to < 0 || to >= photos.length) return;
  const [photo] = photos.splice(from, 1);
  photos.splice(to, 0, photo);
  renderPhotos();
}

function renderPhotos() {
  count.textContent = photos.length ? `${photos.length} 张` : "";
  generate.disabled = saving || photos.length === 0;
  dropzone.disabled = saving;

  list.replaceChildren(...photos.map((photo, index) => {
    const item = document.createElement("li");
    item.className = "photo";
    item.draggable = !saving;
    item.innerHTML = '<img alt="" draggable="false" decoding="async"><div class="photo-info"><span class="photo-name"></span><div class="photo-actions"></div></div>';
    item.querySelector("img").src = photo.preview;
    const name = item.querySelector(".photo-name");
    name.textContent = `${index + 1} · ${photo.file.name}`;
    name.title = photo.file.name;
    const actions = [
      { label: "前移", disabled: index === 0, run: () => movePhoto(index, index - 1) },
      { label: "后移", disabled: index === photos.length - 1, run: () => movePhoto(index, index + 1) },
      { label: "移除", run: () => {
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
    item.addEventListener("dragstart", (event) => {
      if (saving) return;
      dragged = index;
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("text/plain", String(index));
    });
    item.addEventListener("dragover", (event) => {
      if (dragged === undefined || dragged === index) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
      item.setAttribute("data-drop", "");
    });
    item.addEventListener("dragleave", (event) => {
      if (!item.contains(event.relatedTarget)) item.removeAttribute("data-drop");
    });
    item.addEventListener("drop", (event) => {
      item.removeAttribute("data-drop");
      if (dragged === undefined) return;
      event.preventDefault();
      const from = dragged;
      dragged = undefined;
      movePhoto(from, index);
    });
    item.addEventListener("dragend", () => {
      dragged = undefined;
      list.querySelectorAll("[data-drop]").forEach((target) => target.removeAttribute("data-drop"));
    });
    return item;
  }));
}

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

async function request(route, options) {
  const response = await fetch(route, options);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error);
  return data;
}

dropzone.addEventListener("click", () => picker.click());
picker.addEventListener("change", () => {
  addFiles(picker.files);
  picker.value = "";
});
for (const event of ["dragover", "dragleave", "drop"]) {
  dropzone.addEventListener(event, (input) => {
    if (!input.dataTransfer.types.includes("Files")) return;
    input.preventDefault();
    dropzone.classList.toggle("drag-over", event === "dragover" && !saving);
    if (event === "drop") addFiles(input.dataTransfer.files);
  });
}
// 防止图册之外的文件拖放让浏览器离开编辑页。
for (const event of ["dragover", "drop"]) {
  document.addEventListener(event, (input) => {
    if (input.dataTransfer.types.includes("Files")) input.preventDefault();
  });
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (saving || !photos.length) return;
  const details = Object.fromEntries(new FormData(form));
  saving = true;
  form.querySelectorAll("input, textarea").forEach((field) => { field.disabled = true; });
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
    photos.splice(0).forEach(({ preview }) => URL.revokeObjectURL(preview));
    form.reset();
    setDefaultDate();
  } catch (error) {
    if (draft) void request(draft, { method: "DELETE" }).catch(() => {});
    showStatus(error.message || "组图生成失败，请重试。", true);
  } finally {
    saving = false;
    form.querySelectorAll("input, textarea").forEach((field) => { field.disabled = false; });
    renderPhotos();
  }
});

setDefaultDate();
renderPhotos();
