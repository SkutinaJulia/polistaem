const D={"FORMATS":[{"id":"rasskaz","name":"Маленькая","about":"Один день, событие или выходные","photos":"до 40 фото","pages":"12 разворотов","price":4990,"color":"var(--peach)","ink":"var(--ink)","art":"kofe"},{"id":"povest","name":"Семейная","about":"Поездка, свадьба или первый год ребенка","photos":"до 80 фото","pages":"20 разворотов","price":6690,"color":"var(--blue)","ink":"var(--ink)","art":"ozero"},{"id":"roman","name":"Большая","about":"Семейная история за много лет","photos":"до 150 фото","pages":"40 разворотов","price":10490,"color":"var(--plum)","ink":"var(--milk)","art":"domik"}],"LAYOUTS":[{"id":"std","name":"Стандарт","about":"Спокойная верстка, где главные только ваши фото","price":0,"label":"входит в цену"},{"id":"text","name":"С подписями","about":"Фото с датами и короткими историями. 5 подписей включены, следующие за доплату","price":0,"label":"входит в цену"},{"id":"own","name":"Своя верстка","about":"Дизайн по вашим примерам и пожеланиям","price":2000,"label":"+2 000 ₽"}],"THEMES":[["para","Для пары","Мы","kofe","piony",["pink","milk","mint","tomato"]],["travel","Путешествие","Байкал","ozero","chemodan",["blue","milk","peach","sea"]],["semya","Семья","Наш дом","domik","pirog",["mint","blue","milk","sun"]],["deti","Детский альбом","Первый год","mishka","loshadka",["peach","milk","blue","emerald"]],["svadba","Свадьба","Наш день","buket","kolca",["milk","pink","lilac","emerald"]],["pitomec","Питомец","Мой хвост","sobaka","kot",["lilac","milk","mint","sea"]],["prazdnik","День рождения","Тебе 30","tort","shary",["pink","lilac","milk","sea"]]],"MORE_TEXT":1000,"QR":690,"FAST":2500,"MAX":"https://max.ru/u/f9LHodD0cOINVKhJmPlz1b4Wtcmq1clIBzPzFyheK7rqvimtDSrtluoEJv0","TG":"skazki_pro_rebenka"};
// Исходник скриптов. app.js собирается из него: node sobrat.mjs
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const rub = (n) => Math.round(n).toLocaleString("ru-RU") + " ₽";

// Текст заявки копируем и открываем мессенджер
async function send(kind, text, root) {
  const box = $("#msg", root), status = $(".status", root);
  const url = kind === "tg" ? "https://t.me/" + D.TG + "?text=" + encodeURIComponent(text) : D.MAX;
  // копируем до открытия вкладки: после него страница теряет фокус
  const copied = navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject();
  window.open(url, "_blank", "noopener");
  box.value = text;
  box.hidden = false;
  try {
    await copied;
    status.textContent = "Текст скопирован. Вставьте его в чат и отправьте.";
  } catch {
    box.select();
    status.textContent = "Не получилось скопировать. Выделите текст ниже и скопируйте вручную.";
  }
}

// Главная: живая обложка
const tryBox = $("#try");
if (tryBox) {
  const live = $(".book", tryBox), name = $("#tryName");
  let title = $(".tt", live).textContent;
  $$(".chip", tryBox).forEach((chip) => chip.addEventListener("click", () => {
    $$(".chip", tryBox).forEach((c) => c.setAttribute("aria-pressed", c === chip));
    live.style.setProperty("--c", chip.dataset.color);
    live.style.setProperty("--t", chip.dataset.ink);
    title = chip.dataset.title;
    $(".tt", live).textContent = name.value || title;
    Object.assign($(".art", live), { src: chip.dataset.art, alt: chip.dataset.alt });
  }));
  name.addEventListener("input", () => ($(".tt", live).textContent = name.value || title));
}

// Главная: перелистывание разворотов
const spreads = $$(".spread");
let page = 0;
$$("[data-turn]").forEach((b) => b.addEventListener("click", () => {
  page = (page + +b.dataset.turn + spreads.length) % spreads.length;
  spreads.forEach((s, i) => (s.hidden = i !== page));
  $("#pageNo").textContent = `${page + 1} из ${spreads.length}`;
}));

// Сертификат
const cert = $("#cert");
if (cert) {
  $$("[data-send]", cert).forEach((b) => b.addEventListener("click", () => {
    const f = new FormData(cert);
    const text = ["Здравствуйте! Хочу подарочный сертификат на фотокнигу «Полистаем».",
      "Номинал: " + f.get("sum"),
      f.get("to") && "Кому: " + f.get("to"),
      f.get("words") && "Слова на сертификате: " + f.get("words")].filter(Boolean).join("\n");
    send(b.dataset.send, text, cert);
  }));
}

// Конструктор
const form = $("#order");
if (form) {
  const steps = $$(".step", form), tabs = $$(".ribbon button");
  const done = []; // книги, уже добавленные в заказ
  let cur = 0, reached = 0;

  const wanted = new URLSearchParams(location.search).get("format");
  const radio = wanted && $(`input[name=format][value="${CSS.escape(wanted)}"]`, form);
  if (radio) radio.checked = true;

  function current() {
    const f = new FormData(form);
    const format = D.FORMATS.find((x) => x.id === f.get("format"));
    const layout = D.LAYOUTS.find((x) => x.id === f.get("layout"));
    const more = layout.id === "text" && f.get("moreText") ? D.MORE_TEXT : 0;
    const qr = +f.get("qr"), copies = +f.get("copies");
    const one = format.price + layout.price + more;
    const lines = [[`«${format.name}»`, format.price]];
    if (layout.price + more) lines.push([layout.name, layout.price + more]);
    if (qr) lines.push([`Видео по QR: ${qr}`, qr * D.QR]);
    if (copies > 1) lines.push([`Еще экземпляров: ${copies - 1}`, (copies - 1) * one * 0.8]);
    return {
      format, layout, qr, copies, lines,
      photos: f.get("path") === "sam" ? ["расставлю по порядку, пришлю архив"]
        : ["соберите за меня", f.get("link").trim() && "ссылка: " + f.get("link").trim(), f.get("about").trim() && "о чем: " + f.get("about").trim(),
          f.get("order") && "порядок: " + f.get("order"), f.get("main").trim() && "крупно: " + f.get("main").trim()].filter(Boolean),
      cover: f.get("ownCover") ? "своя, по пожеланиям" : f.get("cover"),
      title: f.get("title").trim(), sub: f.get("sub").trim(),
      sum: lines.reduce((s, l) => s + l[1], 0),
    };
  }

  function totals() {
    const books = [...done, current()];
    const discount = books.slice(1).reduce((s, b) => s + b.sum * 0.07, 0);
    const fast = form.elements.fast.checked ? D.FAST : 0;
    return { books, discount, fast, total: books.reduce((s, b) => s + b.sum, 0) - discount + fast };
  }

  function preview() {
    const checked = $("input[name=cover]:checked", form);
    const copy = checked.parentElement.querySelector(".book").cloneNode(true);
    const title = form.elements.title.value.trim(), sub = form.elements.sub.value.trim();
    if (title) $(".tt", copy).textContent = title;
    if (sub) $(".sub", copy).textContent = sub;
    $("#preview").replaceChildren(copy);
  }

  function render() {
    const t = totals();
    const lines = [];
    if (done.length) lines.push([`Книг в заказе: ${t.books.length}`, t.books.reduce((s, b) => s + b.sum, 0)]);
    else lines.push(...t.books[0].lines);
    if (t.discount) lines.push(["Скидка на следующие книги", -t.discount]);
    if (t.fast) lines.push(["Срочно", t.fast]);
    $("#lines").replaceChildren(...lines.map(([n, v]) => {
      const li = document.createElement("li");
      li.append(Object.assign(document.createElement("span"), { textContent: n }), Object.assign(document.createElement("span"), { textContent: rub(v) }));
      return li;
    }));
    $("#total").textContent = rub(t.total);
    $("#moreText").hidden = current().layout.id !== "text";
    $$("[data-path]", form).forEach((box) => (box.hidden = box.dataset.path !== form.elements.path.value));
    $("#toOrder").href = "rasstanovka.html?format=" + current().format.id;
    $("#cart").replaceChildren(...t.books.map((b, i) => {
      const row = document.createElement("div");
      row.className = "row";
      const left = document.createElement("div");
      left.append(Object.assign(document.createElement("h3"), { textContent: `Книга ${i + 1}: «${b.format.name}»` }),
        Object.assign(document.createElement("p"), { textContent: `${b.layout.name}; обложка: ${b.cover}${b.title ? "; надпись: " + b.title : ""}` }));
      if (i < done.length) {
        const del = Object.assign(document.createElement("button"), { type: "button", className: "chip", textContent: "Убрать" });
        del.addEventListener("click", () => { done.splice(i, 1); render(); });
        left.append(del);
      }
      row.append(left, Object.assign(document.createElement("strong"), { textContent: rub(b.sum) }));
      return row;
    }));
    preview();
  }

  function go(n) {
    cur = Math.max(0, Math.min(steps.length - 1, n));
    reached = Math.max(reached, cur);
    steps.forEach((s, i) => (s.hidden = i !== cur));
    tabs.forEach((b, i) => {
      if (i === cur) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current");
      b.disabled = i > reached;
    });
    const ribbon = tabs[cur].parentElement; // на телефоне держим текущий шаг на виду
    ribbon.scrollLeft = tabs[cur].offsetLeft - tabs[0].offsetLeft - (ribbon.clientWidth - tabs[cur].offsetWidth) / 2;
    $("[data-step='-1']").style.visibility = cur ? "visible" : "hidden";
    $("[data-step='1']").hidden = cur === steps.length - 1;
    $(".status", form).textContent = "";
    $("#msg").hidden = true;
  }

  function orderText() {
    const t = totals();
    const out = ["Здравствуйте! Заказ фотокниги «Полистаем»."];
    t.books.forEach((b, i) => {
      out.push("", `Книга ${i + 1}: «${b.format.name}», ${b.format.pages}, ${b.format.photos}`,
        `Обложка: ${b.cover}`);
      if (b.title) out.push(`Надпись: ${b.title}`);
      if (b.sub) out.push(`Снизу: ${b.sub}`);
      out.push(`Фото: ${b.photos.join("; ")}`, `Верстка: ${b.layout.name}`);
      if (b.qr) out.push(`Видео по QR: ${b.qr}`);
      out.push(`Экземпляров: ${b.copies}`, `Стоимость: ${rub(b.sum)}`);
    });
    out.push("");
    if (t.fast) out.push(`Срочно: ${rub(t.fast)}`);
    if (t.discount) out.push(`Скидка на следующие книги: ${rub(t.discount)}`);
    out.push(`Итого: ${rub(t.total)}`);
    const wish = form.elements.wish.value.trim(), promo = form.elements.promo.value.trim();
    if (promo) out.push(`Сертификат или промокод: ${promo}`);
    if (wish) out.push(`Пожелания: ${wish}`);
    return out.join("\n");
  }

  $$("[data-tab]", form).forEach((chip) => chip.addEventListener("click", () => {
    $$("[data-tab]", form).forEach((c) => c.setAttribute("aria-pressed", c === chip));
    $$("[data-covers]", form).forEach((g) => (g.hidden = g.dataset.covers !== chip.dataset.tab));
    $(`[data-covers="${chip.dataset.tab}"] input`, form).checked = true;
    render();
  }));
  $$("[data-step]").forEach((b) => b.addEventListener("click", () => {
    go(cur + +b.dataset.step);
    $(".ribbon").scrollIntoView();
  }));
  tabs.forEach((b) => b.addEventListener("click", () => go(+b.dataset.go)));
  $("#addBook").addEventListener("click", () => {
    done.push(current());
    ["title", "sub", "link", "about", "order", "main"].forEach((n) => (form.elements[n].value = ""));
    form.elements.qr.value = "0";
    form.elements.copies.value = "1";
    render();
    go(0);
    $(".ribbon").scrollIntoView();
  });
  $$("[data-send]", form).forEach((b) => b.addEventListener("click", () => send(b.dataset.send, orderText(), form)));
  form.addEventListener("input", render);
  form.addEventListener("change", render);
  render();
  go(0);
}
