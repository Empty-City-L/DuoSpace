(() => {
  "use strict";

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const screen = $("#screen");
  const viewport = $("#viewport");
  const toastEl = $("#toast");
  const sheetBackdrop = $("#sheet-backdrop");
  const lightbox = $("#lightbox");
  const lightboxImg = $("#lightbox-img");
  const lightboxTitle = $("#lightbox-title");
  const lightboxDate = $("#lightbox-date");

  const photoPool = [
    "assets/photo-warm.jpg",
    "assets/photo-dusk.jpg",
    "assets/photo-sea.jpg",
    "assets/photo-mint.jpg"
  ];
  let photoIndex = 0;
  let toastTimer = 0;

  function showToast(message) {
    toastEl.textContent = message;
    toastEl.classList.add("show");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toastEl.classList.remove("show"), 2200);
  }

  function setStyle(style, notify = false) {
    const next = style === "b" ? "b" : "a";
    document.body.dataset.style = next;
    $$(".style-pill").forEach((button) => {
      button.classList.toggle("active", button.dataset.styleSet === next);
    });
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("style", next);
      window.history.replaceState(null, "", url);
    } catch {
      /* file:// 下部分浏览器不允许改地址，忽略即可 */
    }
    if (notify) {
      showToast(next === "a" ? "已切换：A · 极光液态" : "已切换：B · 柔雾玻璃");
    }
  }

  function go(page, subview) {
    const target = $(`.page[data-page="${page}"]`);
    if (!target) return;
    $$(".page").forEach((item) => item.classList.toggle("active", item === target));
    $$(".tab").forEach((tab) => tab.classList.toggle("active", tab.dataset.nav === page));
    screen.classList.toggle("auth-open", page === "auth");
    viewport.scrollTop = 0;
    closeSheet();
    closeLightbox();
    if (subview) switchSubview(subview);
  }

  function switchSubview(name) {
    const target = $(`.subview[data-subview="${name}"]`);
    if (!target) return;
    $$(".subview").forEach((item) => item.classList.toggle("active", item === target));
    $$("[data-sub-tab]").forEach((button) => {
      button.classList.toggle("active", button.dataset.subTab === name);
    });
  }

  function openSheet(name) {
    closeSheet();
    const sheet = $(`#sheet-${name}`);
    if (!sheet) return;
    sheet.classList.add("open");
    sheet.setAttribute("aria-hidden", "false");
    sheetBackdrop.classList.add("show");
  }

  function closeSheet() {
    $$(".sheet").forEach((sheet) => {
      sheet.classList.remove("open");
      sheet.setAttribute("aria-hidden", "true");
    });
    sheetBackdrop.classList.remove("show");
  }

  function openLightbox(src, caption, date) {
    lightboxImg.src = src;
    lightboxTitle.textContent = caption || "这一刻";
    lightboxDate.textContent = date || "";
    lightbox.classList.add("open");
    lightbox.setAttribute("aria-hidden", "false");
  }

  function closeLightbox() {
    lightbox.classList.remove("open");
    lightbox.setAttribute("aria-hidden", "true");
  }

  function updateBeijingTime() {
    const time = new Intl.DateTimeFormat("zh-CN", {
      timeZone: "Asia/Shanghai",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false
    }).format(new Date());
    $(".status-time").textContent = time;
  }

  function makePetals() {
    const layer = $("#petals");
    if (!layer) return;
    const count = window.matchMedia("(max-width: 720px)").matches ? 12 : 18;
    for (let i = 0; i < count; i += 1) {
      const petal = document.createElement("span");
      petal.className = "petal";
      petal.style.left = `${Math.random() * 100}%`;
      petal.style.setProperty("--s", `${4 + Math.random() * 6}px`);
      petal.style.setProperty("--d", `${14 + Math.random() * 18}s`);
      petal.style.setProperty("--delay", `${-Math.random() * 24}s`);
      petal.style.setProperty("--o", `${0.18 + Math.random() * 0.4}`);
      petal.style.setProperty("--r", `${Math.random() * 70}deg`);
      layer.appendChild(petal);
    }
  }

  function toggleDone(item) {
    item.classList.toggle("done");
    const check = $(".todo-check", item);
    if (check) {
      check.setAttribute("aria-label", item.classList.contains("done") ? "取消完成" : "标记完成");
    }
    updateTodoProgress();
  }

  function updateTodoProgress() {
    const items = $$("#todo-list .todo-item");
    const done = items.filter((item) => item.classList.contains("done")).length;
    const total = items.length || 1;
    const percent = Math.round((done / total) * 100);
    const ring = $(".todo-panel .progress-ring");
    if (ring) {
      ring.style.setProperty("--p", percent);
      $("span", ring).textContent = `${percent}%`;
    }
    const summary = $(".todo-panel .todo-head p");
    if (summary) {
      summary.textContent = `完成 ${done} / ${items.length} 件 · 慢慢来，我们有一辈子的时间`;
    }
    const homeRing = $(".todo-preview .progress-ring");
    if (homeRing) {
      homeRing.style.setProperty("--p", percent);
      $("span", homeRing).textContent = `${percent}%`;
    }
    const homeCopy = $(".todo-preview .todo-copy p");
    if (homeCopy) homeCopy.textContent = `完成 ${done} / ${items.length} 件`;
    const homeStat = $('.stat-card[data-sub="todos"] b');
    if (homeStat) {
      homeStat.innerHTML = `${done}<span class="stat-sub">/${items.length}</span>`;
    }
  }

  function addTodo() {
    const input = $("#todo-input");
    const value = input.value.trim();
    if (!value) {
      showToast("先写下想一起做的事");
      input.focus();
      return;
    }
    const item = document.createElement("div");
    item.className = "todo-item";
    const check = document.createElement("button");
    check.className = "todo-check";
    check.setAttribute("aria-label", "标记完成");
    const text = document.createElement("span");
    text.textContent = value;
    item.append(check, text);
    $("#todo-list").appendChild(item);
    input.value = "";
    updateTodoProgress();
    viewport.scrollTo({ top: viewport.scrollHeight, behavior: "smooth" });
    showToast("已经放进清单了");
  }

  function sendNote() {
    const textarea = $(".composer textarea");
    const content = textarea.value.trim();
    if (!content) {
      showToast("写点什么再说给 TA 听");
      textarea.focus();
      return;
    }
    const mood = $(".mood.active")?.textContent || "💌";
    const row = document.createElement("article");
    row.className = "note-row right";
    const wrap = document.createElement("div");
    wrap.className = "bubble-wrap";
    const meta = document.createElement("div");
    meta.className = "bubble-meta";
    const author = document.createElement("b");
    author.textContent = "小满";
    const time = document.createElement("span");
    time.textContent = "刚刚";
    meta.append(author, time);
    const bubble = document.createElement("div");
    bubble.className = "bubble right";
    bubble.textContent = `${mood} ${content}`;
    wrap.append(meta, bubble);
    const avatar = document.createElement("span");
    avatar.className = "avatar av-bunny";
    avatar.textContent = "🐰";
    row.append(wrap, avatar);
    $(".note-list").appendChild(row);
    textarea.value = "";
    viewport.scrollTo({ top: viewport.scrollHeight, behavior: "smooth" });
    showToast("说给 TA 听了");
  }

  function weekdayOf(value) {
    try {
      return new Intl.DateTimeFormat("zh-CN", {
        timeZone: "Asia/Shanghai",
        weekday: "short"
      }).format(new Date(`${value}T00:00:00+08:00`));
    } catch {
      return "";
    }
  }

  function dayDiff(value) {
    const target = new Date(`${value}T00:00:00+08:00`);
    const now = new Date();
    const today = new Date(`${now.toISOString().slice(0, 10)}T00:00:00+08:00`);
    return Math.round((target - today) / 86400000);
  }

  function saveDate() {
    const title = $("#date-title").value.trim();
    const value = $("#date-value").value;
    if (!title) {
      showToast("先给这个日子起个名字");
      $("#date-title").focus();
      return;
    }
    if (!value) {
      showToast("选一个日期");
      return;
    }
    const diff = dayDiff(value);
    const elapsed = diff < 0;
    const card = document.createElement("article");
    card.className = "date-card glass-card";
    const emoji = document.createElement("span");
    emoji.className = "date-emoji";
    emoji.textContent = "💗";
    const heading = document.createElement("h3");
    heading.textContent = title;
    const count = document.createElement("div");
    count.className = elapsed ? "date-count elapsed" : "date-count";
    const number = document.createElement("b");
    number.textContent = String(Math.abs(diff));
    const unit = document.createElement("span");
    unit.textContent = elapsed ? "天前" : "天后";
    count.append(number, unit);
    const tags = document.createElement("div");
    tags.className = "tag-row";
    const yearly = document.createElement("span");
    yearly.className = "tag";
    yearly.textContent = "每年";
    const dateTag = document.createElement("span");
    dateTag.className = "tag ghost";
    const [year, month, day] = value.split("-");
    dateTag.textContent = `${year}.${month}.${day} · ${weekdayOf(value)}`;
    tags.append(yearly, dateTag);
    const foot = document.createElement("p");
    foot.className = "date-foot";
    foot.textContent = "刚刚添加的日子";
    card.append(emoji, heading, count, tags, foot);
    $(".date-grid").appendChild(card);
    $("#date-title").value = "";
    closeSheet();
    showToast("已经放进纪念日了");
    viewport.scrollTo({ top: viewport.scrollHeight, behavior: "smooth" });
  }

  function saveUpload() {
    const src = $("#upload-preview").src;
    const caption = $("#upload-caption").value.trim() || "这一刻";
    const dateInput = $('input[type="date"]', $("#sheet-upload"));
    const value = dateInput?.value || new Date().toISOString().slice(0, 10);
    const [year, month, day] = value.split("-");
    const readable = `${year}.${month}.${day}`;
    const card = document.createElement("button");
    card.className = "photo-card";
    card.dataset.photo = src;
    card.dataset.caption = caption;
    card.dataset.date = readable;
    const image = document.createElement("img");
    image.src = src;
    image.alt = "";
    const badge = document.createElement("span");
    badge.className = "photo-date";
    badge.textContent = readable;
    card.append(image, badge);
    const firstGrid = $(".photo-grid");
    if (firstGrid) firstGrid.appendChild(card);
    const albumCount = $('.page[data-page="album"] .page-top p');
    if (albumCount) albumCount.textContent = "一共收集了 7 个瞬间";
    $("#upload-caption").value = "";
    closeSheet();
    showToast("已经收进相册了");
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      showToast(`邀请码已复制：${text}`);
    } catch {
      showToast(`邀请码：${text}`);
    }
  }

  document.addEventListener("click", (event) => {
    const target = event.target;

    const styleButton = target.closest("[data-style-set]");
    if (styleButton) {
      setStyle(styleButton.dataset.styleSet, true);
      return;
    }

    const goButton = target.closest("[data-go]");
    if (goButton) {
      go(goButton.dataset.go, goButton.dataset.sub);
      return;
    }

    const navButton = target.closest("[data-nav]");
    if (navButton) {
      go(navButton.dataset.nav);
      return;
    }

    const sheetButton = target.closest("[data-sheet]");
    if (sheetButton) {
      openSheet(sheetButton.dataset.sheet);
      return;
    }

    if (target.closest("[data-close-sheet]") || target === sheetBackdrop) {
      closeSheet();
      return;
    }

    if (target.closest("#lightbox-close") || target.closest(".lightbox-backdrop")) {
      closeLightbox();
      return;
    }

    const photoButton = target.closest("[data-photo]");
    if (photoButton) {
      openLightbox(photoButton.dataset.photo, photoButton.dataset.caption, photoButton.dataset.date);
      return;
    }

    const copyButton = target.closest("[data-copy]");
    if (copyButton) {
      copyText(copyButton.dataset.copy);
      return;
    }

    const toastButton = target.closest("[data-toast]");
    if (toastButton) {
      showToast(toastButton.dataset.toast);
      return;
    }

    const switchEl = target.closest(".switch");
    if (switchEl) {
      switchEl.classList.toggle("on");
      switchEl.setAttribute("aria-checked", switchEl.classList.contains("on") ? "true" : "false");
      return;
    }

    const moodButton = target.closest(".mood");
    if (moodButton) {
      $$(".mood").forEach((mood) => mood.classList.toggle("active", mood === moodButton));
      return;
    }

    const emojiButton = target.closest(".emoji-choice");
    if (emojiButton) {
      $$(".emoji-choice").forEach((emoji) => emoji.classList.toggle("active", emoji === emojiButton));
      $(".profile-avatar").textContent = emojiButton.textContent;
      return;
    }

    const chip = target.closest(".chip");
    if (chip) {
      $$(".chip").forEach((item) => item.classList.toggle("active", item === chip));
      return;
    }

    const subTab = target.closest("[data-sub-tab]");
    if (subTab) {
      switchSubview(subTab.dataset.subTab);
      return;
    }

    const genericSeg = target.closest(".seg");
    if (genericSeg) {
      $$(".seg", genericSeg.parentElement).forEach((item) => item.classList.toggle("active", item === genericSeg));
      return;
    }

    const check = target.closest(".todo-check");
    if (check) {
      toggleDone(check.closest(".todo-item"));
      return;
    }

    if (target.closest("#todo-add")) {
      addTodo();
      return;
    }

    if (target.closest("[data-send-note]")) {
      sendNote();
      return;
    }

    if (target.closest("[data-save-date]")) {
      saveDate();
      return;
    }

    if (target.closest("[data-save-upload]")) {
      saveUpload();
      return;
    }

    if (target.closest("#upload-picker")) {
      photoIndex = (photoIndex + 1) % photoPool.length;
      $("#upload-preview").src = photoPool[photoIndex];
      return;
    }

    if (target.closest("[data-login]")) {
      go("home");
      window.setTimeout(() => showToast("欢迎回来，小满 ♥ 阿柚"), 320);
      return;
    }

    if (target.closest("[data-open-auth]")) {
      go("auth");
      return;
    }

    if (target.closest(".back-home")) {
      go("home");
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeSheet();
      closeLightbox();
      return;
    }
    if (event.key === "Enter" && document.activeElement?.id === "todo-input") {
      event.preventDefault();
      addTodo();
      return;
    }
    const active = document.activeElement;
    if ((event.key === " " || event.key === "Enter") && active?.classList.contains("switch")) {
      event.preventDefault();
      active.click();
    }
  });

  setStyle(new URLSearchParams(window.location.search).get("style") || "a");
  document.body.classList.toggle(
    "embed",
    new URLSearchParams(window.location.search).get("embed") === "1"
  );
  makePetals();
  updateBeijingTime();
  window.setInterval(updateBeijingTime, 30000);
  updateTodoProgress();
})();
