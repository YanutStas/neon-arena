const rowsEl = document.querySelector("#rows");
const chipTypesEl = document.querySelector("#chiprow-types");
const chipLicEl = document.querySelector("#chiprow-license");
const qEl = document.querySelector("#q");
const sampleGridEl = document.querySelector("#sampleGrid");

// Подборка сделана как «лист сравнения». Лицензии у многих источников разные:
// всегда открывайте страницу лицензии/условий и проверяйте конкретный ассет.
const LIBS = [
  {
    name: "Kenney",
    url: "https://kenney.nl/assets",
    types: ["2D", "3D", "UI", "Звук"],
    has: { player: "частично", enemies: "частично", env: "да", ui: "да", audio: "да" },
    license: {
      kind: "CC0 (public domain)",
      note: "Ассеты на страницах Kenney распространяются как CC0; атрибуция не обязательна.",
      url: "https://kenney.nl/assets",
    },
    formats: "PNG, спрайтшиты, тайлсеты; 3D (FBX/OBJ/GLTF в наборах)",
    note: "Один из лучших вариантов для быстрого прототипа в едином стиле.",
  },
  {
    name: "OpenGameArt",
    url: "https://opengameart.org/",
    types: ["2D", "3D", "UI", "Звук"],
    has: { player: "да", enemies: "да", env: "да", ui: "частично", audio: "да" },
    license: {
      kind: "разная (CC0/CC-BY/GPL и др.)",
      note: "Лицензия зависит от конкретного ассета. Важно читать карточку материала.",
      url: "https://opengameart.org/content/faq",
    },
    formats: "PNG, PSD, SVG, аудио; 3D (зависит от ассета)",
    note: "Огромная база. Фильтруйте по лицензии и требуемому формату.",
  },
  {
    name: "itch.io (free assets)",
    url: "https://itch.io/game-assets/free",
    types: ["2D", "3D", "UI", "Звук"],
    has: { player: "да", enemies: "да", env: "да", ui: "да", audio: "да" },
    license: {
      kind: "разная",
      note: "Условия задаёт автор на странице пакета (часто есть коммерческие ограничения).",
      url: "https://itch.io/game-assets",
    },
    formats: "PNG/Aseprite/PSD, WAV/OGG, GLTF/FBX и т.д.",
    note: "Хорошо для поиска паков под стиль: пиксель, lowpoly, sci-fi.",
  },
  {
    name: "Quaternius",
    url: "https://quaternius.com/",
    types: ["3D"],
    has: { player: "да", enemies: "да", env: "да", ui: "нет", audio: "нет" },
    license: {
      kind: "CC0",
      note: "На страницах паков указывается License: CC0.",
      url: "https://quaternius.com/",
    },
    formats: "FBX, OBJ, glTF, Blend (зависит от пакета)",
    note: "3D lowpoly: персонажи, враги, пропсы. Отлично для прототипов и mobile.",
  },
  {
    name: "Poly Haven",
    url: "https://polyhaven.com/",
    types: ["3D"],
    has: { player: "нет", enemies: "нет", env: "да", ui: "нет", audio: "нет" },
    license: {
      kind: "CC0",
      note: "HDRI/текстуры/модели: CC0, можно коммерчески без атрибуции.",
      url: "https://polyhaven.com/license",
    },
    formats: "HDRI, PBR материалы, модели",
    note: "Топовый источник для реалистичных 3D окружений и освещения.",
  },
  {
    name: "ambientCG",
    url: "https://ambientcg.com/",
    types: ["3D"],
    has: { player: "нет", enemies: "нет", env: "да", ui: "нет", audio: "нет" },
    license: {
      kind: "CC0",
      note: "PBR материалы/ассеты под CC0.",
      url: "https://docs.ambientcg.com/license",
    },
    formats: "PBR текстуры (разные карты), ассеты/архивы",
    note: "Большая библиотека материалов. Хорошо для WebGL/Three.js/Unity/UE.",
  },
  {
    name: "3DTextures.me",
    url: "https://3dtextures.me/",
    types: ["3D"],
    has: { player: "нет", enemies: "нет", env: "да", ui: "нет", audio: "нет" },
    license: {
      kind: "CC0",
      note: "PBR и стилизованные текстуры: CC0.",
      url: "https://3dtextures.me/about/",
    },
    formats: "PBR/стилизованные текстуры",
    note: "Хорошее дополнение к ambientCG/Poly Haven.",
  },
  {
    name: "OpenClipart",
    url: "https://openclipart.org/",
    types: ["UI"],
    has: { player: "нет", enemies: "нет", env: "нет", ui: "да", audio: "нет" },
    license: {
      kind: "Public Domain (CC0)",
      note: "Векторные клипарты, удобно для UI/иконок без атрибуции.",
      url: "https://wiki.creativecommons.org/wiki/Openclipart",
    },
    formats: "SVG, PNG",
    note: "Больше про UI/декор, чем про игровые спрайты.",
  },
];

function uniq(arr) {
  return [...new Set(arr)].sort((a, b) => a.localeCompare(b, "ru"));
}

function makeChip(label, group, value) {
  const el = document.createElement("button");
  el.type = "button";
  el.className = "chip";
  el.textContent = label;
  el.dataset.group = group;
  el.dataset.value = value;
  el.dataset.active = "0";
  el.addEventListener("click", () => {
    el.dataset.active = el.dataset.active === "1" ? "0" : "1";
    render();
  });
  return el;
}

function badge(v) {
  const norm = String(v || "").toLowerCase();
  const el = document.createElement("span");
  el.className = "badge";

  if (norm === "да") {
    el.classList.add("ok");
    el.textContent = "есть";
  } else if (norm === "нет") {
    el.classList.add("no");
    el.textContent = "нет";
  } else {
    el.classList.add("mid");
    el.textContent = norm || "—";
  }

  return el;
}

function activeValues(group) {
  const chips = document.querySelectorAll(`.chip[data-group="${group}"]`);
  const on = [];
  for (const ch of chips) if (ch.dataset.active === "1") on.push(ch.dataset.value);
  return on;
}

function matchesFilters(lib) {
  const q = (qEl.value || "").trim().toLowerCase();
  const typesOn = activeValues("type");
  const licOn = activeValues("lic");

  if (typesOn.length) {
    const set = new Set(lib.types);
    if (!typesOn.some((t) => set.has(t))) return false;
  }

  if (licOn.length) {
    const k = (lib.license.kind || "").toLowerCase();
    if (!licOn.some((v) => k.includes(v))) return false;
  }

  if (q) {
    const hay = `${lib.name} ${lib.note} ${lib.formats} ${lib.license.kind} ${lib.types.join(" ")}`.toLowerCase();
    if (!hay.includes(q)) return false;
  }

  return true;
}

function buildRow(lib) {
  const tr = document.createElement("tr");
  tr.tabIndex = 0;
  tr.addEventListener("click", () => window.open(lib.url, "_blank", "noreferrer"));
  tr.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      window.open(lib.url, "_blank", "noreferrer");
    }
  });

  const tdSrc = document.createElement("td");
  tdSrc.innerHTML = `\n    <div class="src">\n      <div class="src__name">${escapeHtml(lib.name)}</div>\n      <div class="src__url">${escapeHtml(lib.url)}</div>\n    </div>\n  `;

  const tdPlayer = document.createElement("td");
  tdPlayer.appendChild(badge(lib.has.player));

  const tdEn = document.createElement("td");
  tdEn.appendChild(badge(lib.has.enemies));

  const tdEnv = document.createElement("td");
  tdEnv.appendChild(badge(lib.has.env));

  const tdUi = document.createElement("td");
  tdUi.appendChild(badge(lib.has.ui));

  const tdAu = document.createElement("td");
  tdAu.appendChild(badge(lib.has.audio));

  const tdLic = document.createElement("td");
  const licUrl = lib.license.url ? String(lib.license.url) : "";
  tdLic.innerHTML = `\n    <div class="lic">\n      <div class="lic__main">${escapeHtml(lib.license.kind)}</div>\n      <div class="lic__warn">${escapeHtml(lib.license.note)}</div>\n      ${
        licUrl
          ? `<a class="lic__link" href="${escapeHtml(licUrl)}" target="_blank" rel="noreferrer">Открыть условия</a>`
          : ""
      }\n    </div>\n  `;

  const tdFmt = document.createElement("td");
  tdFmt.textContent = lib.formats;

  const tdNote = document.createElement("td");
  tdNote.textContent = lib.note;

  tr.append(tdSrc, tdPlayer, tdEn, tdEnv, tdUi, tdAu, tdLic, tdFmt, tdNote);
  return tr;
}

function escapeHtml(s) {
  return String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (typeof text === "string") n.textContent = text;
  return n;
}

async function renderSamples() {
  if (!sampleGridEl) return;

  sampleGridEl.innerHTML = "";
  let data = null;
  try {
    const res = await fetch("assets-samples.json", { cache: "no-store" });
    if (!res.ok) return;
    data = await res.json();
  } catch {
    return;
  }

  for (const block of data || []) {
    const card = el("div", "sampleCard");

    const head = el("div", "sampleHead");
    const title = el("div", "sampleTitle", block.source || "Источник");
    const meta = el("div", "sampleMeta", `${block.license || ""}`);
    head.append(title, meta);

    const body = el("div", "sampleBody");
    for (const col of block.cols || []) {
      const c = el("div", "sampleCol");
      c.appendChild(el("div", "sampleColTitle", col.title || ""));

      const row = el("div", "thumbRow");
      for (const t of col.thumbs || []) {
        const th = el("div", "thumb");
        const img = document.createElement("img");
        img.loading = "lazy";
        img.alt = (t.path || "").split("/").slice(-1)[0] || "ассет";
        img.src = t.src;
        th.appendChild(img);
        row.appendChild(th);
      }

      c.appendChild(row);
      if (col.thumbs && col.thumbs[0] && col.thumbs[0].path) {
        c.appendChild(
          el(
            "div",
            "path",
            `примерные пути: ${col.thumbs
              .slice(0, 2)
              .map((x) => x.path)
              .join(" | ")}${col.thumbs.length > 2 ? " | ..." : ""}`
          )
        );
      }
      body.appendChild(c);
    }

    const foot = el("div", "sampleHead");
    foot.style.borderTop = "1px solid rgba(255,255,255,0.08)";
    foot.style.borderBottom = "none";
    const link = document.createElement("a");
    link.className = "lic__link";
    link.href = block.sourceUrl || "#";
    link.target = "_blank";
    link.rel = "noreferrer";
    link.textContent = "Открыть источник";
    const hint = el("div", "sampleMeta", "Скачано локально: можно смотреть офлайн.");
    foot.append(link, hint);

    card.append(head, body, foot);
    sampleGridEl.appendChild(card);
  }
}

function render() {
  rowsEl.innerHTML = "";
  const filtered = LIBS.filter(matchesFilters);

  for (const lib of filtered) rowsEl.appendChild(buildRow(lib));

  if (!filtered.length) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 9;
    td.style.padding = "18px 12px";
    td.style.color = "rgba(236,250,255,0.72)";
    td.textContent = "Ничего не найдено по текущим фильтрам.";
    tr.appendChild(td);
    rowsEl.appendChild(tr);
  }
}

function init() {
  const types = uniq(LIBS.flatMap((l) => l.types));
  for (const t of types) chipTypesEl.appendChild(makeChip(t, "type", t));

  const lic = uniq(
    LIBS.map((l) => {
      const k = (l.license.kind || "").toLowerCase();
      if (k.includes("cc0")) return "cc0";
      if (k.includes("cc by-nc")) return "cc by-nc";
      if (k.includes("cc by")) return "cc by";
      if (k.includes("gpl") || k.includes("sa")) return "gpl/sa";
      if (k.includes("royalty")) return "royalty";
      if (k.includes("разная")) return "разная";
      if (k.includes("своя")) return "своя";
      return "прочее";
    })
  );

  const mapLabel = {
    "cc0": "CC0",
    "cc by": "CC BY",
    "cc by-nc": "CC BY-NC",
    "gpl/sa": "GPL/SA",
    "royalty": "Royalty-Free",
    "разная": "Разная",
    "своя": "Своя",
    "прочее": "Прочее",
  };

  for (const key of lic) chipLicEl.appendChild(makeChip(mapLabel[key] || key, "lic", key));

  qEl.addEventListener("input", () => render());

  render();
  renderSamples();
}

init();
