// Расстановка фото по порядку. Все хранится только в браузере клиента.
(() => {
  const root = $("#sort");
  const pool = $("#pool"), dlg = $("#pick"), fmt = $("#format");
  const PAGES = { rasskaz: 12, povest: 20, roman: 40 }; // разворотов в формате
  let items = []; // {id, name, file, thumb, url, w, h, n, big, cover, first, caption}
  let open = null;

  const wanted = new URLSearchParams(location.search).get("format");
  if (PAGES[wanted]) fmt.value = wanted;

  // черновик в IndexedDB, чтобы не пропал после закрытия вкладки
  const db = new Promise((ok) => {
    try {
      const r = indexedDB.open("polistaem", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("foto", { keyPath: "id" });
      r.onsuccess = () => ok(r.result);
      r.onerror = () => ok(null);
    } catch { ok(null); }
  });
  let saveFailed = false;
  async function store(action) {
    const d = await db;
    if (!d) { saveFailed = true; return; }
    return new Promise((ok) => {
      const tx = d.transaction("foto", "readwrite");
      const res = action(tx.objectStore("foto"));
      tx.oncomplete = () => ok(res && res.result);
      tx.onerror = tx.onabort = () => { saveFailed = true; ok(); };
    });
  }
  const save = (it) => store((s) => s.put({ ...it, url: undefined }));

  const ordered = () => items.filter((i) => i.n).sort((a, b) => a.n - b.n);
  const renumber = (list = ordered()) => list.forEach((it, i) => { if (it.n !== i + 1) { it.n = i + 1; save(it); } });

  function thumb(file) {
    return new Promise((ok) => {
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => {
        const k = Math.min(1, 600 / Math.max(img.naturalWidth, img.naturalHeight));
        const c = document.createElement("canvas");
        c.width = Math.round(img.naturalWidth * k);
        c.height = Math.round(img.naturalHeight * k);
        const g = c.getContext("2d");
        g.fillStyle = "#fff";
        g.fillRect(0, 0, c.width, c.height);
        g.drawImage(img, 0, 0, c.width, c.height);
        c.toBlob((b) => { URL.revokeObjectURL(url); ok({ thumb: b, w: img.naturalWidth, h: img.naturalHeight }); }, "image/jpeg", 0.82);
      };
      img.onerror = () => { URL.revokeObjectURL(url); ok({ thumb: null, w: 0, h: 0 }); };
      img.src = url;
    });
  }

  const el = (tag, props = {}, ...kids) => {
    const e = Object.assign(document.createElement(tag), props);
    e.append(...kids);
    return e;
  };
  const picture = (it) => (it.url ? el("img", { src: it.url, alt: it.name }) : el("span", { textContent: it.name }));
  const tags = (it) => [it.cover && "обложка", it.first && "первая", it.big && "крупно"].filter(Boolean).join(", ");

  // крупные и первая по одному на странице, остальные парами одной ориентации
  function layout(list) {
    const pages = [];
    for (let i = 0; i < list.length; i++) {
      const a = list[i], b = list[i + 1];
      const wide = (x) => x.w > x.h;
      if (!a.big && !a.first && b && !b.big && !b.first && wide(a) === wide(b)) {
        pages.push({ items: [a, b], col: wide(a) });
        i++;
      } else pages.push({ items: [a], col: false });
    }
    return pages;
  }

  function render() {
    pool.replaceChildren(...items.map((it) => {
      const b = el("button", { type: "button", className: it.n ? "on" : "" }, picture(it));
      b.setAttribute("aria-label", it.n ? `${it.name}, номер ${it.n}` : `${it.name}, добавить в книгу`);
      if (it.n) {
        b.append(el("span", { className: "num", textContent: it.n }), el("span", { className: "edit", textContent: "изменить" }));
        if (tags(it)) b.append(el("span", { className: "tag", textContent: tags(it) }));
      }
      b.onclick = () => {
        if (it.n) return show(it);
        it.n = ordered().length + 1;
        save(it);
        render();
      };
      return b;
    }));
    const list = ordered(), pages = layout(list.filter((i) => !i.cover || i.first));
    const spreadsNeed = Math.ceil(pages.length / 2), limit = PAGES[fmt.value];
    $("#count").textContent = !items.length ? "" :
      `В книге ${list.length} из ${items.length} фото, разворотов: ${spreadsNeed} из ${limit}.` +
      (spreadsNeed > limit ? " Не помещается: уберите часть или выберите книгу побольше." : "") +
      (saveFailed ? " Черновик не сохраняется в этом браузере: не закрывайте страницу, пока не скачаете архив." : "");
    $("#result").hidden = !list.length;
    const cover = list.find((i) => i.cover);
    $("#coverBox").replaceChildren(...(cover ? [picture(cover), el("b", { textContent: "Фото на обложку" })]
      : [el("p", { textContent: "Фото на обложку не выбрано. Нажмите на пронумерованный снимок и отметьте «На обложку», если нужно." })]));
    const leaves = el("div", { className: "leaves" });
    for (let i = 0; i < pages.length; i += 2) {
      leaves.append(el("div", { className: "leaf2" }, ...[pages[i], pages[i + 1]].map((p) =>
        el("div", { className: "leaf" + (p && p.col ? " col" : "") }, ...(p ? p.items.map((it) => el("div", {}, picture(it))) : [])))));
    }
    $("#book").replaceChildren(leaves);
  }

  function show(it) {
    open = it;
    $("img", dlg).src = it.url || "";
    $("#caption").value = it.caption || "";
    const small = it.w && Math.max(it.w, it.h) < 1600;
    $("#marks").replaceChildren(...[["cover", "На обложку"], ["first", "На первую страницу"], ["big", "Крупно"]].map(([key, label]) => {
      const c = el("button", { type: "button", className: "chip", textContent: label });
      c.setAttribute("aria-pressed", !!it[key]);
      c.onclick = () => {
        it[key] = !it[key];
        if (it[key] && key !== "big") items.forEach((o) => { if (o !== it && o[key]) { o[key] = false; save(o); } });
        if (key === "first" && it.first) { // первую страницу ставим в начало
          renumber([it, ...ordered().filter((o) => o !== it)]);
        }
        save(it);
        render();
        show(it);
      };
      return c;
    }), ...(small ? [el("p", { textContent: "Снимок небольшой: крупная печать может выйти нечеткой. Лучше прислать оригинал." })] : []));
    if (!dlg.open) dlg.showModal();
  }

  $("#caption").oninput = (e) => { open.caption = e.target.value; save(open); };
  $("#ok").onclick = () => dlg.close();
  $("#unpick").onclick = () => {
    Object.assign(open, { n: 0, cover: false, first: false, big: false });
    save(open);
    renumber();
    dlg.close();
    render();
  };
  $$("[data-move]", dlg).forEach((b) => (b.onclick = () => {
    const list = ordered(), i = list.indexOf(open), j = i + +b.dataset.move;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    renumber(list);
    render();
  }));

  async function add(files) {
    let k = 0;
    for (const file of files) {
      $("#count").textContent = `Добавляю фото: ${++k} из ${files.length}`;
      const t = await thumb(file);
      const it = { id: Date.now() + "-" + k + "-" + Math.random().toString(36).slice(2, 7), name: file.name, file, ...t, n: 0, caption: "" };
      it.url = it.thumb && URL.createObjectURL(it.thumb);
      items.push(it);
      await save(it);
    }
    render();
  }
  $("#files").onchange = (e) => { add([...e.target.files]).then(() => (e.target.value = "")); };
  $("#addLabel").onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); $("#files").click(); } };
  $("#all").onclick = () => {
    let n = ordered().length;
    items.filter((i) => !i.n).forEach((i) => { i.n = ++n; save(i); });
    render();
  };
  $("#clear").onclick = () => {
    if (!items.length || !confirm("Убрать все фото и начать заново?")) return;
    items = [];
    store((s) => s.clear());
    render();
  };
  fmt.onchange = render;

  // ZIP без сжатия: фото и так сжаты
  const CRC = Array.from({ length: 256 }, (_, n) => {
    for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
    return n >>> 0;
  });
  function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = CRC[(c ^ bytes[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }
  const bytesOf = (list) => {
    const out = new DataView(new ArrayBuffer(list.reduce((s, [size]) => s + size, 0)));
    let at = 0;
    for (const [size, v] of list) {
      if (size === 2) out.setUint16(at, v, true); else out.setUint32(at, v, true);
      at += size;
    }
    return out.buffer;
  };
  async function zip(entries, progress) {
    const parts = [], central = [];
    let offset = 0, k = 0;
    for (const [name, blob] of entries) {
      progress(++k, entries.length);
      const nameBytes = new TextEncoder().encode(name);
      const crc = crc32(new Uint8Array(await blob.arrayBuffer()));
      const common = [[2, 20], [2, 0x800], [2, 0], [2, 0], [2, 0x21], [4, crc], [4, blob.size], [4, blob.size], [2, nameBytes.length], [2, 0]];
      parts.push(bytesOf([[4, 0x04034b50], ...common]), nameBytes, blob);
      central.push(bytesOf([[4, 0x02014b50], [2, 20], ...common, [2, 0], [2, 0], [2, 0], [4, 0], [4, offset]]), nameBytes);
      offset += 30 + nameBytes.length + blob.size;
    }
    const size = central.reduce((s, p) => s + p.byteLength, 0);
    const end = bytesOf([[4, 0x06054b50], [2, 0], [2, 0], [2, entries.length], [2, entries.length], [4, size], [4, offset], [2, 0]]);
    return new Blob([...parts, ...central, end], { type: "application/zip" });
  }

  const fileName = (it) => {
    const ext = (it.name.match(/\.[a-z0-9]+$/i) || [".jpg"])[0].toLowerCase();
    const marks = [it.cover && "oblozhka", it.first && "pervaya", it.big && "krupno"].filter(Boolean).join("_");
    return String(it.n).padStart(3, "0") + (marks ? "_" + marks : "") + ext;
  };
  const summary = () => {
    const list = ordered(), f = D.FORMATS.find((x) => x.id === fmt.value);
    return [`Книга «${f.name}», ${f.photos}, ${f.pages}`, `Фото по порядку: ${list.length}`, "",
      ...list.map((i) => fileName(i) + (tags(i) ? ` [${tags(i)}]` : "") + (i.caption ? ` – ${i.caption}` : ""))].join("\r\n");
  };

  $("#zip").onclick = async () => {
    const status = $(".status:not(#count)", root), button = $("#zip");
    button.disabled = true;
    try {
      const entries = [["Порядок.txt", new Blob(["﻿" + summary()])], ...ordered().map((i) => [fileName(i), i.file])];
      const blob = await zip(entries, (k, n) => (status.textContent = `Собираю архив: ${k} из ${n}`));
      const a = el("a", { href: URL.createObjectURL(blob), download: "polistaem-kniga.zip" });
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      status.textContent = `Архив готов, ${Math.max(1, Math.round(blob.size / 1048576))} МБ. Отправьте его нам файлом или ссылкой.`;
    } catch {
      status.textContent = "Не получилось собрать архив: возможно, не хватило памяти. Попробуйте с компьютера.";
    }
    button.disabled = false;
  };

  $$("[data-send]", root).forEach((b) => (b.onclick = () => {
    const f = D.FORMATS.find((x) => x.id === fmt.value);
    send(b.dataset.send, `Здравствуйте! Расставил(а) фото для книги «Полистаем».\nФормат: «${f.name}», фото: ${ordered().length}.\nАрхив с фото пришлю следующим сообщением или ссылкой.`, root);
  }));

  store((s) => s.getAll()).then((saved) => {
    items = (saved || []).sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }));
    items.forEach((i) => (i.url = i.thumb && URL.createObjectURL(i.thumb)));
    render();
  });
})();
