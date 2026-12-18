"use strict";

const ui = Object.fromEntries([
  "book", "chapter", "verse", "query", "search-form", "search-button", "feedback",
  "passage-category", "passage-title", "edition", "scripture", "reader-nav", "previous",
  "next", "go-books", "viewer", "book-model", "toggle-model", "model-help", "model-reference",
  "model-verse", "model-category", "model-leaf", "announcement", "version", "version-note",
  "edition-credit", "model-edition", "daily-trigger", "daily-dialog", "daily-close",
  "daily-date", "daily-quote", "daily-reference", "daily-edition", "daily-read", "daily-notifications",
  "share-button", "share-dialog", "share-close", "share-reference", "share-whatsapp", "share-instagram",
  "share-facebook", "share-copy", "share-download", "share-status"
].map(id => [id, document.getElementById(id)]));

const hero = document.querySelector(".hero");
const book = ui["book-model"];
const viewer = ui.viewer;
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const mobile = matchMedia("(max-width: 720px)");
let rotation = [18, -29, -8];
let drag;
let pageAnimation;
let scanIndex;
const openingPassage = { book: 18, chapter: 23, start: 0, end: 0 };
let current = openingPassage;
let mode = "passage";

const aliases = [
  "gn gen", "ex exo", "lv lev", "nm num", "dt deu", "js jos", "jz jui juizes", "rt rth rut ruth",
  "1sm 1sam", "2sm 2sam", "1rs 1re", "2rs 2re", "1cr 1cron 1chr", "2cr 2cron 2chr", "ed esd",
  "ne nee neh nehemias", "et est esther", "job", "sl sal psa salmo psalmo psalmos", "pv prov pro",
  "ec ecl ecc ecclesiastes", "ct cc cant cantares", "is isa", "jr jer", "lm lam lamentacoes de jeremias",
  "ez eze", "dn dan", "os ose", "jl joe", "am", "ob oba", "jn jon", "mq miq miqueas",
  "na nau nah nahum", "hc hab habacuc", "sf sof", "ag age agg aggeo", "zc zac zacharias",
  "ml mal malachias", "mt mat mattheus", "mc mar", "lc luc", "jo jhn", "at ato act actos",
  "rm rom", "1co 1cor 1corinthios", "2co 2cor 2corinthios", "gl gal", "ef efe eph ephesios",
  "fp flp fil philippenses", "cl col", "1ts 1tes 1thessalonicenses", "2ts 2tes 2thessalonicenses",
  "1tm 1tim 1timotheo", "2tm 2tim 2timotheo", "tt tit", "fm flm fl filemon philemon",
  "hb heb", "tg tia thi thiago", "1pe 1ped", "2pe 2ped", "1jo 1jhn", "2jo 2jhn", "3jo 3jhn",
  "jd jud", "ap apo apocalypse"
];

function fold(text) {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

function bookKey(text) {
  return fold(text.trim()).replace(/^(iii|ii|i)\s+(?=\p{L})/u, number =>
    ({ i: "1", ii: "2", iii: "3" })[number.trim()]
  ).replace(/[^a-z0-9]/g, "");
}

const defaultBible = typeof BIBLE === "undefined" ? [] : BIBLE;
const defaultEdition = LOCAL_EDITIONS[0];
const editionList = new Map([...LOCAL_EDITIONS, ...LINKED_EDITIONS].map(entry => [entry.id, entry]));
const bookTitles = [...defaultBible.map(([name]) => name), ...EXTRA_BOOKS.map(([, name]) => name)];
const codes = [...BOOK_CODES, ...EXTRA_BOOKS.map(([code]) => code)];
const editionData = new Map();
let bible = defaultBible;
let activeEdition = defaultEdition;
let activeBooks = [];
let editionRequest = 0;
const dailyPassages = [
  ["PSA", 23, 1], ["ISA", 41, 10], ["JHN", 14, 27], ["PSA", 46, 1], ["ROM", 15, 13],
  ["JOS", 1, 9], ["1PE", 5, 7], ["PSA", 121, 2], ["PHP", 4, 13], ["MAT", 11, 28],
  ["PSA", 34, 18], ["2TI", 1, 7], ["PRO", 3, 5], ["ROM", 12, 12], ["ISA", 40, 31],
  ["PSA", 37, 5], ["2CO", 12, 9], ["JHN", 16, 33], ["PSA", 27, 1], ["1JN", 4, 19],
  ["DEU", 31, 8], ["HEB", 10, 23], ["PSA", 139, 14], ["MAT", 5, 16], ["COL", 3, 15],
  ["PSA", 119, 105], ["GAL", 6, 9], ["ISA", 43, 2], ["LAM", 3, 23], ["PHP", 4, 7],
  ["PSA", 118, 24], ["1TH", 5, 16], ["HEB", 13, 8], ["PSA", 56, 3], ["JHN", 15, 9],
  ["PRO", 16, 3], ["1CO", 16, 14], ["PSA", 145, 18], ["EPH", 4, 32], ["ROM", 8, 28],
  ["PSA", 147, 3], ["JAS", 1, 5], ["1TH", 5, 18], ["PSA", 62, 8], ["MAT", 6, 33],
  ["PHP", 1, 6], ["PSA", 31, 24], ["ROM", 8, 38], ["NUM", 6, 24], ["1CO", 13, 13],
  ["JHN", 8, 12], ["PSA", 55, 22], ["2TH", 3, 16], ["PSA", 16, 11], ["ISA", 26, 3],
  ["JAS", 4, 8], ["2CO", 5, 7], ["PSA", 90, 14], ["HEB", 4, 16], ["COL", 3, 17]
];
const dailyStorageKey = "luz-da-palavra.versiculo-do-dia";
const dailyDateFormat = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long" });
let dailyShownOn;
let featuredPassage;
let shareData;
const nameIndex = new Map();
for (const [index, name] of bookTitles.entries()) {
  nameIndex.set(bookKey(name), index);
  const bookAliases = index < BOOK_CODES.length ? aliases[index] : EXTRA_BOOKS[index - BOOK_CODES.length][2];
  for (const alias of bookAliases.split(" ")) nameIndex.set(bookKey(alias), index);
}
nameIndex.set("lamentacoesdejeremias", 24);
nameIndex.set("atosdosapostolos", 43);

function make(tag, value, className) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (value) node.textContent = value;
  return node;
}

function chaptersFor(index) {
  return bible[index]?.[1] ?? [];
}

function chapterNumbers(index) {
  return chaptersFor(index).flatMap((rows, offset) => rows?.length ? [offset + 1] : []);
}

function options(select, entries, selected) {
  select.replaceChildren(...entries.map(([value, text]) => new Option(text, value)));
  select.value = String(selected);
}

function versesFor(passage) {
  return chaptersFor(passage.book)[passage.chapter - 1];
}

function valid(passage) {
  if (!passage || !Number.isSafeInteger(passage.chapter)) return false;
  const verses = versesFor(passage);
  if (!verses?.length) return false;
  if (!passage.start) return passage.end === 0;
  const contains = verse => verses.some(([first, , last = first]) => verse >= first && verse <= last);
  return passage.end >= passage.start && contains(passage.start) && contains(passage.end);
}

function testament(index) {
  if (index >= BOOK_CODES.length) return "Livros deuterocanônicos";
  return index < 39 ? "Antigo Testamento" : "Novo Testamento";
}

function passageName({ book, chapter, start, end }) {
  const name = bookTitles[book] + " " + chapter;
  if (!start) return name;
  return name + ":" + start + (end > start ? "–" + end : "");
}

function setFeedback(message) {
  ui.feedback.textContent = message;
  ui.feedback.hidden = !message;
}

function setPanel(category, title, showNav) {
  ui["passage-category"].textContent = category;
  ui["passage-title"].textContent = title;
  ui.edition.hidden = !showNav;
  ui["reader-nav"].hidden = !showNav;
  ui["share-button"].hidden = !showNav || typeof ui["share-dialog"].showModal !== "function";
}

function externalLink(url, label, className) {
  const link = make("a", label, className);
  link.href = url;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  return link;
}

function sourceUrl(edition, passage) {
  if (edition.publisher || edition.source || edition.reader) return edition.publisher || edition.source || edition.reader;
  const { book, chapter, start, end } = passage;
  const range = start ? String(start) + (end > start ? "-" + end : "") : "";
  if (edition.portal) {
    const code = PORTAL_BOOK_CODES[book] ?? PORTAL_CATHOLIC_CODES[codes[book]];
    const verse = range ? "/" + range : "";
    return "https://www.bibliaonline.com.br/" + edition.portal + "/" + encodeURIComponent(code) + "/" + chapter + verse;
  }
  const verse = range ? "." + range : "";
  return "https://www.bible.com/pt/bible/" + edition.youVersion + "/" + codes[book] + "." + chapter + verse;
}

function savePassage(passage) {
  const reference = [passage.book + 1, passage.chapter, passage.start, passage.end].join(".");
  const version = activeEdition === defaultEdition ? "" : "&versao=" + activeEdition.id;
  const hash = "#passagem=" + reference + version;
  if (location.hash !== hash) history.pushState(null, "", hash);
}

function showSource(passage) {
  const publisher = Boolean(activeEdition.publisher);
  const name = publisher ? activeEdition.name : passageName(passage);
  const category = publisher ? "Catálogo da editora" : testament(passage.book);
  setPanel(category, name, !publisher);
  ui.edition.hidden = false;
  const explanation = publisher
    ? "Consulte as informações desta edição no catálogo da editora."
    : activeEdition.reader
      ? "Procure " + name + " no leitor desta edição."
      : "Leia esta passagem na edição " + activeEdition.short + " em outra aba.";
  const label = publisher ? "Consultar edição na editora" :
    activeEdition.reader ? "Abrir leitor · " + activeEdition.short : "Abrir " + name + " · " + activeEdition.short;
  ui.scripture.replaceChildren(
    make("p", explanation, "reader-status"),
    externalLink(sourceUrl(activeEdition, passage), label, "source-button")
  );
}

function setPassage(passage, { animate = true, remember = true, announce = true, highlight = 0 } = {}) {
  if (!valid(passage)) return;
  current = passage;
  mode = "passage";
  const chapter = versesFor(passage);
  const rows = passage.start
    ? chapter.filter(([first, , last = first]) => last >= passage.start && first <= passage.end)
    : chapter;
  const name = passageName(passage);
  const category = testament(passage.book);
  const selected = passage.start === passage.end ? passage.start : "range";
  const verses = [[0, "Todos"], ...chapter.flatMap(([first, , last = first]) =>
    Array.from({ length: last - first + 1 }, (_, index) => [first + index, String(first + index)]))];
  if (selected === "range") verses.splice(1, 0, ["range", passage.start + "–" + passage.end]);
  ui.book.value = String(passage.book);
  options(ui.chapter, chapterNumbers(passage.book).map(number => [number, String(number)]), passage.chapter);
  options(ui.verse, verses, selected);
  setFeedback("");
  setPanel(category, name, true);
  let previewText = rows[0][1];
  if (activeEdition.source) {
    const fragment = document.createDocumentFragment();
    for (const [first, text, last = first] of rows) {
      const label = first === last ? String(first) : first + "–" + last;
      const row = make("p", "", "verse-line");
      if (highlight && first <= highlight && highlight <= last) {
        row.id = "daily-verse-in-chapter";
        row.classList.add("verse-line-daily");
        row.tabIndex = -1;
        previewText = text;
      }
      row.append(make("span", label, "verse-number"), make("span", text, "verse-text"));
      fragment.append(row);
    }
    ui.scripture.replaceChildren(fragment);
  } else {
    showSource(passage);
  }
  ui["edition-credit"].firstElementChild.href = sourceUrl(activeEdition, passage);
  ui.previous.disabled = !neighbor(-1);
  ui.next.disabled = !neighbor(1);
  if (remember) savePassage(passage);
  if (announce) ui.announcement.textContent = "Passagem aberta: " + name + " · " + activeEdition.short;
  if (animate && !activeEdition.publisher) {
    openBook(name, category, activeEdition.source ? previewText : "Leia a passagem na fonte pelo painel de leitura.");
  }
}

function neighbor(direction) {
  let { book, chapter } = current;
  const chapters = chapterNumbers(book);
  chapter = chapters[chapters.indexOf(chapter) + direction];
  if (!chapter) {
    book = activeBooks[activeBooks.indexOf(book) + direction];
    chapter = chapterNumbers(book).at(direction < 0 ? -1 : 0);
  }
  return chapter ? { book, chapter, start: 0, end: 0 } : null;
}

function reference(input) {
  const exactBook = nameIndex.get(bookKey(input));
  if (exactBook !== undefined) return { book: exactBook, chapter: 1, start: 0, end: 0 };
  const parsed = /^(.*?)\s*(\d+)\s*(?:[:,.]\s*(\d+)\s*(?:[-–—]\s*(\d+)\s*)?)?$/u.exec(input);
  if (!parsed) return null;
  const [, name, number, first, last] = parsed;
  const book = nameIndex.get(bookKey(name));
  if (book === undefined) return null;
  const singleChapterVerse = !first && chapterNumbers(book).length === 1 && Number(number) > 1;
  const chapter = singleChapterVerse ? 1 : Number(number);
  const start = singleChapterVerse ? Number(number) : Number(first ?? 0);
  const end = Number(last ?? start);
  if (first === "0" || (first && !start)) return { book, chapter, start: -1, end };
  return { book, chapter, start, end };
}

function words(text) {
  return fold(text).replace(/[^a-z0-9]+/g, " ").trim();
}

function lookupText(query) {
  if (!activeEdition.source) {
    setFeedback("Para buscar palavras nesta edição, consulte a fonte pelo painel de leitura.");
    return;
  }
  scanIndex ??= activeBooks.flatMap(book =>
    chaptersFor(book).flatMap((rows, index) =>
      (rows ?? []).map(([start, text, end = start]) => ({
        passage: { book, chapter: index + 1, start, end },
        text,
        normalized: words(text)
      }))
    )
  );
  const needle = words(query);
  const hits = needle ? scanIndex.filter(({ normalized }) => normalized.includes(needle)) : [];
  if (hits.length === 1) {
    setPassage(hits[0].passage);
    revealReading();
    return;
  }
  mode = "results";
  setPanel("Busca · " + activeEdition.short, "Resultados da busca", false);
  const status = hits.length
    ? (hits.length > 40 ? "Primeiros 40 de " + hits.length : hits.length) + " resultados para “" + query + "”."
    : "Nenhum versículo encontrado para “" + query + "”.";
  ui.announcement.textContent = status;
  ui.scripture.replaceChildren(make("p", status, "reader-status"));
  if (!hits.length) {
    ui.scripture.append(make("p", "Tente outra palavra ou uma referência como João 3:16.", "reader-status"));
    return;
  }
  const list = make("ul", "", "result-list");
  for (const { passage, text } of hits.slice(0, 40)) {
    const item = make("li");
    const button = make("button", "", "result-button");
    button.type = "button";
    button.append(make("span", passageName(passage), "result-ref"), make("span", text, "verse-text"));
    button.addEventListener("click", () => {
      setPassage(passage);
      revealReading();
    });
    item.append(button);
    list.append(item);
  }
  ui.scripture.append(list);
}

function revealReading(animate = true) {
  ui["passage-title"].focus({ preventScroll: true });
  if (!mobile.matches) return;
  const target = mode === "passage" && animate ? hero : ui["passage-title"];
  const rect = target.getBoundingClientRect();
  if (rect.top < 0 || rect.top + Math.min(rect.height, 250) > innerHeight) {
    target.scrollIntoView({ block: mode === "passage" ? "center" : "start", behavior: reducedMotion.matches ? "instant" : "smooth" });
  }
}

function setRotation(x, y, z) {
  rotation = [x, y, z];
  book.style.setProperty("--x", x + "deg");
  book.style.setProperty("--y", y + "deg");
  book.style.setProperty("--z", z + "deg");
}

function setViewer(visible) {
  if (visible && viewer.hidden) {
    viewer.hidden = false;
    hero.classList.add("is-interactive");
    viewer.getBoundingClientRect();
  } else if (!visible) {
    viewer.hidden = true;
    hero.classList.remove("is-interactive", "is-open");
    pageAnimation?.cancel();
  }
  ui["model-help"].hidden = !visible;
  ui["toggle-model"].setAttribute("aria-expanded", String(visible));
  ui["toggle-model"].lastElementChild.textContent = visible ? "Voltar à capa" : "Explorar em 3D";
}

function openBook(name, category, text) {
  drag = null;
  viewer.classList.remove("is-dragging");
  ui["model-reference"].textContent = name;
  ui["model-category"].textContent = category;
  ui["model-verse"].textContent = text;
  setViewer(true);
  const alreadyOpen = hero.classList.contains("is-open");
  setRotation(13, -3, -4);
  hero.classList.add("is-open");
  if (!alreadyOpen || reducedMotion.matches) return;
  pageAnimation?.cancel();
  pageAnimation = ui["model-leaf"].animate([
    { transform: "translateZ(2px) rotateY(0deg)", opacity: 1 },
    { transform: "translateZ(2px) rotateY(-100deg)", opacity: 1, offset: 0.62 },
    { transform: "translateZ(2px) rotateY(-174deg)", opacity: 0 }
  ], { duration: 590, easing: "cubic-bezier(.24,.66,.28,1)" });
}

function editionGroups() {
  return [
    ["Leitura neste site", LOCAL_EDITIONS],
    ["Leitura na fonte", LINKED_EDITIONS.filter(edition => !edition.publisher)],
    ["Catálogo da editora", LINKED_EDITIONS.filter(edition => edition.publisher)]
  ].map(([label, editions]) => {
    const group = make("optgroup");
    group.label = label;
    for (const edition of editions) {
      group.append(new Option(edition.short + " — " + edition.name, edition.id));
    }
    return group;
  });
}

function populateBooks() {
  activeBooks = bible.flatMap((entry, index) => entry && chapterNumbers(index).length ? [index] : []);
  const groups = new Map();
  for (const index of activeBooks) {
    const category = testament(index);
    if (!groups.has(category)) {
      const group = make("optgroup");
      group.label = category;
      groups.set(category, group);
    }
    groups.get(category).append(new Option(bookTitles[index], index));
  }
  ui.book.replaceChildren(...groups.values());
}

function setVersionNote(message) {
  ui["version-note"].textContent = message;
  ui["version-note"].hidden = !message;
}

function updateEditionLabels() {
  ui.edition.textContent = activeEdition.short;
  ui["model-edition"].textContent = activeEdition.short;
  const note = activeEdition.publisher
    ? "Informações no catálogo da editora."
    : "A leitura abre na fonte, em outra aba.";
  setVersionNote(activeEdition.note ?? (activeEdition.source ? "" : note));
  ui.query.placeholder = activeEdition.source ? "Ex.: João 3:16 ou esperança" : "Ex.: João 3:16";
  const footer = ui["edition-credit"];
  footer.replaceChildren(externalLink(sourceUrl(activeEdition, current), activeEdition.credit));
  if (activeEdition.original) footer.append(" · ", externalLink(activeEdition.original, "Site original"));
  if (activeEdition.licenseUrl) {
    footer.append(" · ", externalLink(activeEdition.licenseUrl, activeEdition.license));
    footer.append(" · Texto estruturado para leitura");
  } else if (activeEdition.license) {
    footer.append(" · " + activeEdition.license);
  }
}

function setPassageControls(disabled) {
  for (const field of [ui.book, ui.chapter, ui.verse, ui.query, ui["search-button"]]) field.disabled = disabled;
}

async function fetchEditionData(id) {
  if (editionData.has(id)) return editionData.get(id);
  const response = await fetch("edicoes/" + id + ".json");
  if (!response.ok) throw new Error("Falha ao carregar a edição");
  const data = await response.json();
  if (!Array.isArray(data) || !data.some(entry => Array.isArray(entry?.[1]) && entry[1].length)) {
    throw new Error("Edição sem passagens");
  }
  editionData.set(id, data);
  return data;
}

function loadEdition(edition) {
  if (edition === defaultEdition) return defaultBible;
  if (edition.source) return fetchEditionData(edition.id);
  if (edition.coverage === "nt") return defaultBible.map((entry, index) => index < 39 ? null : entry);
  if (edition.coverage === "catholic") {
    return fetchEditionData("referencias-catolicas").then(data => defaultBible.concat(data));
  }
  return defaultBible;
}

function nearestPassage(passage) {
  if (valid(passage)) return passage;
  const chapter = { ...passage, start: 0, end: 0 };
  if (valid(chapter)) return chapter;
  const book = activeBooks.includes(passage.book) ? passage.book : activeBooks[0];
  return { book, chapter: chapterNumbers(book)[0], start: 0, end: 0 };
}

async function selectEdition(edition, passage, { remember = true, animate = true, highlight = 0 } = {}) {
  const request = ++editionRequest;
  ui.version.value = edition.id;
  setPassageControls(true);
  ui.previous.disabled = ui.next.disabled = true;
  ui.scripture.setAttribute("aria-busy", "true");
  setVersionNote("Carregando " + edition.short + "…");
  try {
    const data = await loadEdition(edition);
    if (request !== editionRequest) return;
    activeEdition = edition;
    bible = data;
    scanIndex = undefined;
    populateBooks();
    const selected = nearestPassage(passage);
    current = selected;
    updateEditionLabels();
    if (edition.publisher) setViewer(false);
    setPassage(selected, { animate, remember, announce: animate, highlight });
    if (selected !== passage && animate && !edition.publisher) {
      setFeedback("A passagem anterior não está disponível nesta edição. Exibindo " + passageName(selected) + ".");
    }
  } catch {
    if (request !== editionRequest) return;
    ui.version.value = activeEdition.id;
    setPassage(current, { animate: false, remember: false, announce: false });
    setVersionNote("Não foi possível carregar " + edition.short + ". Selecione a versão para tentar novamente.");
  } finally {
    if (request === editionRequest) {
      setPassageControls(Boolean(activeEdition.publisher));
      ui.scripture.setAttribute("aria-busy", "false");
    }
  }
}

function readHash() {
  const params = new URLSearchParams(location.hash.slice(1));
  const match = /^(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(params.get("passagem") ?? "");
  if (!match) return null;
  const [, b, c, s, e] = match.map(Number);
  const edition = editionList.get(params.get("versao")) ?? defaultEdition;
  return { edition, passage: { book: b - 1, chapter: c, start: s, end: e } };
}

function dailySeen(day) {
  if (dailyShownOn === day) return true;
  try {
    return localStorage.getItem(dailyStorageKey) === day;
  } catch {
    return false;
  }
}

function localDayNumber(date) {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000;
}

function rememberDailyVerse(day) {
  dailyShownOn = day;
  try {
    localStorage.setItem(dailyStorageKey, day);
  } catch {
    // Keep the current day's state in this tab when storage is unavailable.
  }
}

function showDailyVerse(manual = false) {
  const dialog = ui["daily-dialog"];
  if (dialog.open || (!manual && document.visibilityState !== "visible")) return;

  const date = new Date();
  const dayNumber = localDayNumber(date);
  const day = String(dayNumber);
  if (!manual && dailySeen(day)) return;
  const index = ((dayNumber % dailyPassages.length) + dailyPassages.length) % dailyPassages.length;
  const [code, chapter, verse] = dailyPassages[index];
  const passage = { book: codes.indexOf(code), chapter, start: verse, end: verse };

  const showCurrentEdition = activeEdition.source && valid(passage);
  const edition = showCurrentEdition ? activeEdition : defaultEdition;
  const rows = showCurrentEdition ? versesFor(passage) : defaultBible[passage.book][1][chapter - 1];
  const [, quote] = rows.find(([first, , last = first]) => first <= verse && verse <= last);
  ui["daily-date"].textContent = dailyDateFormat.format(date);
  ui["daily-quote"].textContent = "“" + quote + "”";
  ui["daily-reference"].textContent = passageName(passage);
  ui["daily-edition"].textContent = edition.short;
  featuredPassage = { edition, passage };
  dialog.showModal();
  rememberDailyVerse(day);
}

function initializeDailyVerse() {
  const dialog = ui["daily-dialog"];
  if (typeof dialog.showModal !== "function") return;
  if (document.documentElement.hasAttribute("data-android-app")) {
    ui["daily-notifications"].hidden = false;
    const launch = new URLSearchParams(location.search);
    const day = String(localDayNumber(new Date()));
    if (launch.get("dia-notificacao") === day) rememberDailyVerse(day);
  }
  ui["daily-trigger"].disabled = false;
  ui["daily-trigger"].addEventListener("click", () => showDailyVerse(true));
  ui["daily-close"].addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", event => {
    if (event.target === dialog) dialog.close();
  });
  ui["daily-read"].addEventListener("click", async () => {
    const { edition, passage } = featuredPassage;
    dialog.close();
    const chapter = { ...passage, start: 0, end: 0 };
    const options = { highlight: passage.start };
    if (edition === activeEdition) {
      setPassage(chapter, options);
    } else {
      await selectEdition(edition, chapter, options);
    }
    const highlightedVerse = document.getElementById("daily-verse-in-chapter");
    if (!highlightedVerse) {
      revealReading(false);
      return;
    }
    highlightedVerse.focus({ preventScroll: true });
    highlightedVerse.scrollIntoView({ block: "center", behavior: reducedMotion.matches ? "instant" : "smooth" });
  });
  document.addEventListener("visibilitychange", () => showDailyVerse());
  showDailyVerse();
}

function publicShareUrl(edition, passage) {
  if (!edition.source) return sourceUrl(edition, passage);
  const source = new URL(edition.source);
  const module = source.hostname === "ebible.org" ? source.searchParams.get("id") : null;
  if (module && passage.book < BOOK_CODES.length) {
    const chapter = String(passage.chapter).padStart(2, "0");
    const verse = passage.start ? "#V" + passage.start : "";
    return "https://ebible.org/" + module + "/" + codes[passage.book] + chapter + ".htm" + verse;
  }
  if (passage.book >= BOOK_CODES.length) return edition.source;
  return sourceUrl({ youVersion: 212 }, passage);
}

function shareExcerpt(text, limit) {
  if (text.length <= limit) return text;
  const space = text.lastIndexOf(" ", limit);
  return text.slice(0, space > 0 ? space : limit).trimEnd() + "…";
}

function selectedShareData() {
  const reference = passageName(current);
  const edition = activeEdition.short;
  const link = publicShareUrl(activeEdition, current);
  const label = reference + " · " + edition;
  const rows = activeEdition.source ? versesFor(current).filter(([first, , last = first]) =>
    !current.start || (first <= current.end && last >= current.start)) : [];
  const text = rows.map(([, verse]) => verse).join(" ");
  const attribution = activeEdition.licenseUrl ? activeEdition.credit + " · " + activeEdition.license : "";
  const message = [
    label,
    text ? "“" + shareExcerpt(text, 950) + "”" : "",
    attribution ? attribution + " " + activeEdition.licenseUrl : "",
    "Leia a referência: " + link
  ].filter(Boolean).join("\n\n");
  return { reference, edition, label, link, text, message, attribution };
}

function cardLines(context, text, width) {
  const lines = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const candidate = line ? line + " " + word : word;
    if (line && context.measureText(candidate).width > width) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawShareCard(data) {
  const canvas = document.createElement("canvas");
  const width = 900;
  canvas.width = width;
  const context = canvas.getContext("2d");
  const text = data.text
    ? "“" + shareExcerpt(data.text, 530) + "”"
    : "Leia esta passagem na edição " + data.edition + ".";
  context.font = "40px Georgia, serif";
  const lines = cardLines(context, text, 728);
  context.font = "20px Arial, sans-serif";
  const credits = data.attribution ? cardLines(context, data.attribution, 728) : [];
  canvas.height = Math.max(640, 320 + lines.length * 54 + credits.length * 28);
  context.fillStyle = "#193124";
  context.fillRect(0, 0, width, canvas.height);
  context.strokeStyle = "#b89c62";
  context.lineWidth = 2;
  context.strokeRect(34, 34, width - 68, canvas.height - 68);
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillStyle = "#dfc686";
  context.font = "bold 23px Arial, sans-serif";
  context.fillText("LUZ DA PALAVRA", width / 2, 91);
  context.fillStyle = "#fff8e5";
  context.font = "40px Georgia, serif";
  const articleHeight = lines.length * 54 + credits.length * 28;
  const start = (canvas.height - articleHeight - 90) / 2;
  lines.forEach((line, index) => context.fillText(line, width / 2, start + index * 54));
  const referenceY = start + lines.length * 54 + 30;
  context.fillStyle = "#dfc686";
  context.font = "bold 29px Arial, sans-serif";
  context.fillText(data.label, width / 2, referenceY, 720);
  context.font = "20px Arial, sans-serif";
  credits.forEach((line, index) => context.fillText(line, width / 2, referenceY + 44 + index * 28));
  return canvas;
}

function sharePayloadForAndroid(platform) {
  if (!shareData || !ui["share-dialog"].open) return null;
  const card = platform === "whatsapp" ? "" : drawShareCard(shareData).toDataURL("image/png");
  return { title: shareData.label, message: shareData.message, card };
}

function createShareImage() {
  const canvas = drawShareCard(shareData);
  return new Promise(resolve => canvas.toBlob(resolve, "image/png"));
}

function downloadShareImage(blob) {
  const link = make("a");
  const url = URL.createObjectURL(blob);
  link.href = url;
  link.download = "luz-da-palavra-versiculo.png";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
  ui["share-status"].textContent = "Cartão pronto para publicar.";
}

async function shareInstagramCard(event) {
  event.preventDefault();
  const blob = await createShareImage();
  if (!blob) return;
  const file = new File([blob], "luz-da-palavra-versiculo.png", { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) {
    ui["share-status"].textContent = "Escolha o Instagram no menu de compartilhamento.";
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (error) {
      if (error.name === "AbortError") return;
    }
  }
  downloadShareImage(blob);
}

async function copySharedPassage() {
  try {
    await navigator.clipboard.writeText(shareData.message);
  } catch {
    const input = make("textarea", "", "visually-hidden");
    input.value = shareData.message;
    ui["share-dialog"].append(input);
    input.select();
    const copied = document.execCommand("copy");
    input.remove();
    if (!copied) {
      ui["share-status"].textContent = "O navegador não permitiu copiar a passagem.";
      return;
    }
  }
  ui["share-status"].textContent = "Passagem copiada.";
}

function initializeSharing() {
  const dialog = ui["share-dialog"];
  if (typeof dialog.showModal !== "function") return;
  const android = document.documentElement.hasAttribute("data-android-app");
  if (android) {
    for (const platform of ["whatsapp", "instagram", "facebook"]) {
      const link = ui["share-" + platform];
      link.href = "./compartilhar/" + platform;
      link.removeAttribute("target");
    }
  } else {
    ui["share-instagram"].addEventListener("click", shareInstagramCard);
    ui["share-download"].addEventListener("click", async () => {
      const blob = await createShareImage();
      if (blob) downloadShareImage(blob);
    });
  }
  ui["share-button"].addEventListener("click", () => {
    shareData = selectedShareData();
    ui["share-reference"].textContent = shareData.label;
    ui["share-status"].textContent = "";
    if (!android) {
      ui["share-whatsapp"].href = "https://wa.me/?text=" + encodeURIComponent(shareData.message);
      ui["share-facebook"].href = "https://www.facebook.com/sharer/sharer.php?u=" + encodeURIComponent(shareData.link);
    }
    dialog.showModal();
  });
  ui["share-close"].addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", event => {
    if (event.target === dialog) dialog.close();
  });
  ui["share-copy"].addEventListener("click", copySharedPassage);
}

ui["toggle-model"].addEventListener("click", () => {
  if (!viewer.hidden) {
    setViewer(false);
    return;
  }
  setRotation(18, -29, -8);
  setViewer(true);
});

viewer.addEventListener("pointerdown", event => {
  if (!event.isPrimary || event.button !== 0) return;
  drag = { id: event.pointerId, x: event.clientX, y: event.clientY, rotation };
  viewer.setPointerCapture(event.pointerId);
  viewer.classList.add("is-dragging");
});

viewer.addEventListener("pointermove", event => {
  if (drag?.id !== event.pointerId) return;
  const [x, y, z] = drag.rotation;
  setRotation(x - (event.clientY - drag.y) * .45, y + (event.clientX - drag.x) * .55, z);
});

for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
  viewer.addEventListener(type, () => {
    drag = null;
    viewer.classList.remove("is-dragging");
  });
}

viewer.addEventListener("keydown", event => {
  const changes = { ArrowUp: [12, 0], ArrowDown: [-12, 0], ArrowLeft: [0, -12], ArrowRight: [0, 12] };
  if (!Object.hasOwn(changes, event.key)) return;
  event.preventDefault();
  const [dx, dy] = changes[event.key];
  setRotation(rotation[0] + dx, rotation[1] + dy, rotation[2]);
});

if (defaultBible.length) {
  initializeSharing();
  ui.version.replaceChildren(...editionGroups());
  ui.version.disabled = false;
  const initial = readHash();
  selectEdition(initial?.edition ?? defaultEdition, initial?.passage ?? openingPassage, {
    remember: false, animate: Boolean(initial)
  }).then(initializeDailyVerse);

  ui.version.addEventListener("change", () => selectEdition(editionList.get(ui.version.value), current));
  ui["go-books"].addEventListener("click", () => {
    if (ui.book.disabled) {
      ui.version.focus();
      return;
    }
    ui.book.focus();
    if (typeof ui.book.showPicker === "function" && window === window.top) ui.book.showPicker();
  });
  ui.book.addEventListener("change", () => {
    const book = Number(ui.book.value);
    setPassage({ book, chapter: chapterNumbers(book)[0], start: 0, end: 0 });
  });
  ui.chapter.addEventListener("change", () => {
    setPassage({ ...current, chapter: Number(ui.chapter.value), start: 0, end: 0 });
  });
  ui.verse.addEventListener("change", () => {
    const number = Number(ui.verse.value);
    if (Number.isFinite(number)) setPassage({ ...current, start: number, end: number });
  });
  ui.previous.addEventListener("click", () => {
    setPassage(neighbor(-1));
    revealReading(false);
  });
  ui.next.addEventListener("click", () => {
    setPassage(neighbor(1));
    revealReading(false);
  });

  ui.query.addEventListener("input", () => setFeedback(""));
  ui["search-form"].addEventListener("submit", event => {
    event.preventDefault();
    const query = ui.query.value.trim();
    if (!query) {
      setFeedback("Digite uma passagem ou palavra para buscar.");
      ui.query.focus();
      return;
    }
    const passage = reference(query);
    if (passage && !valid(passage)) {
      setFeedback("Essa referência não está disponível nesta versão. Confira o livro, capítulo e versículo.");
      return;
    }
    setFeedback("");
    if (passage) {
      setPassage(passage);
      revealReading();
    } else {
      lookupText(query);
      if (mode === "results") revealReading();
    }
  });
  addEventListener("popstate", () => {
    const target = readHash();
    if (target) {
      selectEdition(target.edition, target.passage, { remember: false });
    } else if (!location.hash) {
      setViewer(false);
      selectEdition(defaultEdition, openingPassage, { animate: false, remember: false });
    }
  });
} else {
  ui.scripture.setAttribute("aria-busy", "false");
  ui.scripture.replaceChildren(make("p", "O texto bíblico não carregou. Atualize a página para tentar novamente.", "reader-status"));
}
