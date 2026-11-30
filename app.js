"use strict";
const main = document.querySelector("#main");
const communityAvailable = typeof api === "function";
const catalog = Array.isArray(window.CATALOG) ? window.CATALOG : [];
const iconPaths = {
    bookmark: '<path d="M6 4h12v17l-6-4-6 4z"/>', plus: '<path d="M12 5v14M5 12h14"/>',
    left: '<path d="m14 5-7 7 7 7"/>', right: '<path d="m9 5 7 7-7 7"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4.5 4.5"/>',
    book: '<path d="M3 5c4-1 6 0 9 2 3-2 5-3 9-2v13c-4-1-6 0-9 2-3-2-5-3-9-2zM12 7v13"/>',
    external: '<path d="M14 3h7v7m0-7L11 13M10 5H4v15h15v-6"/>', check: '<path d="m4 12 5 5L20 6"/>'
};
const icon = name => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${iconPaths[name] || ""}</svg>`;
document.querySelectorAll("[data-icon]").forEach(el => { el.innerHTML = icon(el.dataset.icon); });
const esc = value => String(value ?? "").replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[ch]);
function external(value) { try {
    const u = new URL(value);
    return u.protocol === "https:" ? esc(u.href) : "";
}
catch {
    return "";
} }
function readStore(key, fallback) { try {
    return JSON.parse(localStorage.getItem("wearindex:" + key)) ?? fallback;
}
catch {
    return fallback;
} }
function putStore(key, value) { try {
    localStorage.setItem("wearindex:" + key, JSON.stringify(value));
    return true;
}
catch {
    return false;
} }
let saved = new Set([].concat(readStore("saved", [])).filter(x => typeof x === "string"));
let slide = 0, version = 0, noticeTimer;
let filter = "全部", query = "", communityFilter = "";
let me = null;
const byId = id => catalog.find(s => s.id === id);
const photo = (s) => `./images/${encodeURIComponent(s.id)}.webp`;
const styleMood = { minimal: ["通勤", "日常"], cityboy: ["日常", "周末"], vintage: ["周末", "日常"], outdoor: ["户外", "周末"], monochrome: ["通勤", "周末"], preppy: ["通勤", "日常"] };
const filters = ["全部", "通勤", "日常", "周末", "户外"];
const slides = [
    { id: "minimal", photo: "hero", tag: "THE EDIT", first: "日常里的", second: "极简主义", intro: "从一件宽松西装开始，掌握都市通勤的轮廓与比例。", alt: "克莱因蓝光影中的黑色西装与白色内搭" },
    { id: "cityboy", photo: "cityboy", tag: "CITY NOTES", first: "街头漫步的", second: "宽松分寸", intro: "把衬衫、宽裤与运动鞋放在一起，找到自然的层次。", alt: "日系街头风格的宽松造型" },
    { id: "outdoor", photo: "outdoor", tag: "FIELD NOTES", first: "城市之外的", second: "户外灵感", intro: "从防风外层到轻便鞋履，把机能细节带回日常。", alt: "城市户外风格造型" }
];
function notify(text) { const el = document.querySelector("#notice"); el.textContent = text; el.classList.add("show"); clearTimeout(noticeTimer); noticeTimer = setTimeout(() => el.classList.remove("show"), 2100); }
function slideContent() {
    const s = slides[slide];
    const style = byId(s.id);
    return `
      <div class="hero-stage">
        <img class="hero-image" src="./images/${s.photo}.webp" alt="${s.alt}" fetchpriority="high">
        ${slide === 0 ? '<div class="cover-orbit" aria-hidden="true"></div>' : ""}
        <div class="hero-copy">
          <div class="overline">编辑特辑 <span>/</span> ${s.tag}</div>
          <h1><span>${s.first}</span><span>${s.second}</span></h1>
          <p>${s.intro}</p>
          <a class="btn" href="#/style/${s.id}">${icon("book")}阅读穿搭指南</a>
        </div>
      </div>
      <div class="hero-strip">
        <a class="frame-caption" href="#/style/${s.id}"><span>${esc(style.name)}</span><i lang="en">${esc(style.en)}</i></a>
        <div class="hero-controls">
          <span class="hero-count" aria-live="polite">0${slide + 1}<i></i><small>0${slides.length}</small></span>
          <button class="circle" data-slide="-1" aria-label="上一个特辑">${icon("left")}</button>
          <button class="circle" data-slide="1" aria-label="下一个特辑">${icon("right")}</button>
        </div>
      </div>`;
}
function heading(title, en) { return `<div class="heading-pair"><h2>${title}</h2><i lang="en">${en}</i></div>`; }
function saveButton(s) { const on = saved.has(s.id); return `<button class="save-icon ${on ? "saved" : ""}" data-save="${s.id}" aria-pressed="${on}" aria-label="${on ? "取消收藏" : "收藏"}${esc(s.name)}">${icon("bookmark")}</button>`; }
function card(s, guides = false) {
    return `<article class="card"><a class="card-main" href="#/style/${s.id}"><div class="card-photo"><img src="${photo(s)}" alt="${esc(s.name)}穿搭示范" loading="lazy"></div><div class="card-meta">${esc(s.en)}</div><h3>${esc(guides ? s.title : s.name)}</h3><p>${esc(guides ? s.intro : s.description)}</p></a>${saveButton(s)}</article>`;
}
function pageHead(eyebrow, title, en, description = "") { return `<div class="page-head"><div class="eyebrow">${eyebrow}</div><div class="heading-pair"><h1>${title}</h1><i lang="en">${en}</i></div>${description ? `<p>${description}</p>` : ""}</div>`; }
function empty(text, link = "", label = "") { return `<div class="empty"><p>${text}</p>${link ? `<a class="btn outline" href="${link}">${label}</a>` : ""}</div>`; }
function filterBar() { return `<div class="filterbar"><div class="filters" role="group" aria-label="按场景筛选">${filters.map(f => `<button class="filter ${f === filter ? "on" : ""}" data-filter="${f}" aria-pressed="${f === filter}">${f === "全部" ? "全部风格" : f}</button>`).join("")}</div><label class="searchbox">${icon("search")}<input type="search" id="style-search" aria-label="搜索风格或单品" placeholder="搜索风格或单品" value="${esc(query)}"></label></div>`; }
function updateCards() {
    const list = catalog.filter(s => (filter === "全部" || styleMood[s.id]?.includes(filter)) && [s.name, s.en, s.description, ...s.tags, ...s.pieces.map(p => p.name)].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
    const el = main.querySelector("#cards");
    if (!el)
        return;
    el.className = list.length ? "card-grid" : "";
    el.innerHTML = list.length ? list.map(s => card(s, location.hash.startsWith("#/guides"))).join("") : empty("没有匹配的风格。可以换个单品名称，或查看全部风格。") + '<button class="btn outline" data-clear>清除筛选</button>';
    main.querySelectorAll("[data-filter]").forEach(b => { const on = b.dataset.filter === filter; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
}
function home(guides = false) {
    main.innerHTML = (guides ? pageHead("OUTFIT JOURNAL", "穿搭教程", "Style Guides", "把一套造型拆成几步，看懂版型、配色与鞋履之间的关系。") : `<section class="hero ${slide ? "alt" : ""}" aria-label="编辑特辑">${slideContent()}</section>`) + `<section class="${guides ? "" : "explore"}">${guides ? "" : `<div class="section-head">${heading("探索风格", "Style Index")}<span class="result-count">${String(catalog.length).padStart(2, "0")} styles</span></div><p class="section-desc">从喜欢的造型出发，找到适合自己的穿搭方式。</p>`}${filterBar()}<div id="cards"></div></section>`;
    updateCards();
}
function currentRoute() { const parts = location.hash.replace(/^#\/?/, "").split("/"); return [parts[0] || "home", decodeURIComponentSafe(parts[1] || "")]; }
function decodeURIComponentSafe(s) { try {
    return decodeURIComponent(s);
}
catch {
    return "";
} }
function back(href = "#/", label = "发现风格") { return `<a class="crumb" href="${href}">${icon("left")}${label}</a>`; }
function detail(s) {
    main.innerHTML = back() + `<article><div class="detail-cover"><figure class="detail-frame"><img class="detail-img" src="${photo(s)}" alt="${esc(s.name)}完整搭配"><figcaption>衣序编辑部 · AI 造型示意图</figcaption></figure><div class="detail-text"><div class="eyebrow">风格档案 / STYLE FILE</div><h1>${esc(s.name)}</h1><div class="style-en">${esc(s.en)}</div><p>${esc(s.description)}</p><div class="chips">${s.tags.map(t => `<span class="chip">${esc(t)}</span>`).join("")}</div><button class="btn outline detail-save" data-save="${s.id}" aria-pressed="${saved.has(s.id)}">${icon("bookmark")}${saved.has(s.id) ? "已收藏" : "收藏风格"}</button></div></div><div class="detail-layout"><section><div class="eyebrow section-kicker">编辑部教程 / HOW TO WEAR</div><h2 class="article-title">${esc(s.title)}</h2><p class="lead">${esc(s.intro)}</p><ol class="steps">${s.steps.map(step => `<li><h3>${esc(step.title)}</h3><p>${esc(step.text)}</p></li>`).join("")}</ol><p class="source">延伸阅读 · <a class="inline-link" href="${external(s.source.url)}" target="_blank" rel="noopener noreferrer">${esc(s.source.name)}</a></p></section><aside class="shop-list"><h2>搭配单品</h2>${s.pieces.map(p => `<div class="piece"><small>${esc(p.brand)}</small><h3>${esc(p.name)}</h3><p>${esc(p.note)}</p><a class="inline-link" href="${external(p.url)}" target="_blank" rel="noopener noreferrer">查看${esc(p.kind)}</a></div>`).join("")}</aside></div></article>`;
}
function savedPage() { const arr = catalog.filter(s => saved.has(s.id)); main.innerHTML = pageHead("PERSONAL COLLECTION", "我的收藏", "Bookmarks", "保存在这台设备上的风格指南，购物前可以随时回来看看。") + (arr.length ? `<div class="card-grid">${arr.map(s => card(s)).join("")}</div>` : empty("还没有收藏。点击风格图上的书签，建立自己的穿搭参考。", "#/", "探索风格")); }
const titles = { home: "发现风格", guides: "穿搭教程", community: "创作者社区", saved: "我的收藏", publish: "发布教程", author: "创作者主页", post: "创作者教程" };
function render(resetScroll = true) {
    const [page, id] = currentRoute(), stamp = ++version;
    let nav = page === "style" ? "home" : ["post", "publish", "author"].includes(page) ? "community" : page;
    document.querySelectorAll("[data-nav]").forEach(a => { a.classList.toggle("active", a.dataset.nav === nav); if (a.dataset.nav === nav)
        a.setAttribute("aria-current", "page");
    else
        a.removeAttribute("aria-current"); });
    document.title = (titles[page] || byId(id)?.name || "页面") + " · 衣序 Wear Index";
    if (page === "home" || page === "guides")
        home(page === "guides");
    else if (page === "style" && byId(id))
        detail(byId(id));
    else if (!communityAvailable && ["community", "publish", "author", "post", "discussion"].includes(page))
        main.innerHTML = pageHead("COMMUNITY", "创作者社区暂未开放", "Community") + empty("目前可以浏览编辑部的穿搭教程，查看推荐单品并收藏喜欢的风格。", "#/guides", "返回穿搭教程");
    else if (page === "saved")
        savedPage();
    else
        main.innerHTML = empty("找不到这个页面。", "#/", "返回首页");
    if (resetScroll)
        window.scrollTo({ top: 0, behavior: "instant" });
}
main.addEventListener("error", event => { const img = event.target; if (img.tagName === "IMG" && img.dataset.fallback) {
    const fallback = byId(img.dataset.fallback);
    delete img.dataset.fallback;
    if (fallback)
        img.src = photo(fallback);
} }, true);
main.addEventListener("click", event => {
    const b = event.target.closest("button");
    if (!b)
        return;
    if (b.hasAttribute("data-slide")) {
        slide = (slide + Number(b.dataset.slide) + slides.length) % slides.length;
        const h = main.querySelector(".hero");
        h.classList.toggle("alt", slide !== 0);
        h.innerHTML = slideContent();
        h.querySelector(`[data-slide="${b.dataset.slide}"]`).focus({ preventScroll: true });
    }
    else if (b.hasAttribute("data-filter")) {
        filter = b.dataset.filter;
        updateCards();
    }
    else if (b.hasAttribute("data-save")) {
        const id = b.dataset.save, on = !saved.has(id);
        on ? saved.add(id) : saved.delete(id);
        if (!putStore("saved", [...saved]))
            notify("仅在当前页面保留收藏");
        else
            notify(on ? "已加入我的收藏" : "已取消收藏");
        if (currentRoute()[0] === "saved") {
            savedPage();
            return;
        }
        if (b.classList.contains("detail-save"))
            b.innerHTML = icon("bookmark") + (on ? "已收藏" : "收藏风格");
        else {
            b.classList.toggle("saved", on);
            b.setAttribute("aria-label", (on ? "取消收藏" : "收藏") + byId(id).name);
        }
        b.setAttribute("aria-pressed", on);
    }
    else if (b.hasAttribute("data-community-filter")) {
        communityFilter = b.dataset.communityFilter;
        render(false);
    }
    else if (b.hasAttribute("data-clear")) {
        filter = "全部";
        query = "";
        main.querySelector("#style-search").value = "";
        updateCards();
    }
    else if (b.hasAttribute("data-retry"))
        render(false);
});
main.addEventListener("input", event => { if (event.target.id === "style-search") {
    query = event.target.value;
    updateCards();
} });
window.addEventListener("hashchange", () => { communityFilter = ""; filter = "全部"; query = ""; render(); main.focus({ preventScroll: true }); });
render();
