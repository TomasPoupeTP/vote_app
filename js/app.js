import { backend, isDemo, AppError } from "./backend.js";
import { qrCanvas } from "./qr.js";

const REFRESH_MS = 5000;
const app = document.getElementById("app");
let view = 0; // zvyšuje se při každém přechodu, aby staré odpovědi nepřepsaly novou obrazovku
let timer;

// Text vždy vkládáme jako textové uzly, takže ho prohlížeč nikdy nevykoná jako HTML.
function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.flat().filter((c) => c != null && c !== false));
  return node;
}
function toast(text) {
  const t = document.getElementById("toast");
  t.textContent = text;
  t.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.remove("show"), 2500);
}
function message(e) {
  if (e instanceof AppError) return e.message;
  console.error(e);
  return "Něco se pokazilo. Zkus to znovu.";
}
async function busy(button, error, fn) {
  button.disabled = true;
  error.textContent = "";
  try { await fn(); } catch (e) { error.textContent = message(e); } finally { button.disabled = false; }
}
function plural(n, one, few, many) {
  return `${n} ${n === 1 ? one : n >= 2 && n <= 4 ? few : many}`;
}

// ---- Pozvánky otevřené v tomto zařízení ----
const RECENT = "voteApp.recent";
const recent = () => JSON.parse(localStorage.getItem(RECENT) || "[]");
const forget = (id) => localStorage.setItem(RECENT, JSON.stringify(recent().filter((p) => p.id !== id)));
function remember(id, title) {
  const rest = recent().filter((p) => p.id !== id);
  localStorage.setItem(RECENT, JSON.stringify([{ id, title }, ...rest].slice(0, 20)));
}

function newId() {
  const abc = "abcdefghjkmnpqrstuvwxyz23456789";
  return Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => abc[b % abc.length]).join("");
}

// ---- Úvod: založení svatby ----
function field(label, props) {
  const input = el("input", { type: "text", ...props });
  return [input, el("label", { className: "field" }, label, input)];
}

function showHome() {
  const [title, titleField] = field("Kdo se bere", { maxLength: 200, required: true, placeholder: "Např. Anna a Jakub" });
  const [date, dateField] = field("Datum", { type: "date" });
  const [place, placeField] = field("Místo", { maxLength: 200, placeholder: "Např. Zahrada u mlýna" });
  const options = el("div");
  const addOption = (value = "") => {
    const input = el("input", { type: "text", maxLength: 100, placeholder: "Část dne", value });
    input.setAttribute("aria-label", "Část dne");
    const row = el("div", { className: "option-edit" }, input,
      el("button", {
        type: "button", textContent: "✕", title: "Odebrat", ariaLabel: "Odebrat část dne",
        onclick: () => { if (options.children.length > 1) row.remove(); else input.value = ""; },
      }));
    options.append(row);
    return input;
  };
  ["Obřad", "Hostina", "Večerní zábava"].forEach(addOption);

  const error = el("p", { className: "error" });
  error.setAttribute("role", "alert");
  const submit = el("button", { className: "primary", textContent: "Vytvořit pozvánku" });
  const form = el("form", { className: "card" },
    el("h1", { textContent: "Nová svatba" }), titleField, dateField, placeField,
    el("p", { className: "muted", textContent: "Části dne, ze kterých si hosté vyberou" }),
    options,
    el("button", { type: "button", textContent: "Přidat část dne", onclick: () => {
      if (options.children.length >= 30) toast("Víc než 30 částí přidat nejde.");
      else addOption().focus();
    } }),
    submit, error);
  form.onsubmit = (e) => {
    e.preventDefault();
    busy(submit, error, async () => {
      const texts = [...options.querySelectorAll("input")].map((i) => i.value.trim()).filter(Boolean);
      const name = title.value.trim();
      if (!name) throw new AppError("Napiš, kdo se bere.");
      if (!texts.length) throw new AppError("Vyplň aspoň jednu část dne.");
      if (new Set(texts).size < texts.length) throw new AppError("Některá část dne je tam dvakrát.");
      const id = newId();
      await backend.createPoll(id, {
        title: name, date: date.value, place: place.value.trim(), owner: await backend.uid(), open: true,
        options: Object.fromEntries(texts.map((t, i) => [`o${i + 1}`, t])),
      });
      remember(id, name);
      location.hash = `#/p/${id}`;
    });
  };
  const items = recent();
  app.replaceChildren(form, ...(items.length ? [el("section", { className: "card list" },
    el("h2", { textContent: "Otevřené pozvánky" }),
    items.map((p) => el("a", { href: `#/p/${p.id}`, textContent: p.title })))] : []));
}

// ---- Pozvánka ----
const optionIds = (poll) => Object.keys(poll.options).sort((a, b) => a.slice(1) - b.slice(1));
const people = (votes) => votes.reduce((sum, v) => sum + v.count, 0);
const nameList = (votes) => votes.map((v) => (v.count > 1 ? `${v.name} (${v.count})` : v.name)).join(", ");

function invitation(poll) {
  const date = poll.date && new Date(`${poll.date}T12:00`).toLocaleDateString("cs-CZ",
    { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  return [el("p", { className: "kicker", textContent: "Zveme vás na svatbu" }), el("h1", { textContent: poll.title }),
    (date || poll.place) && el("p", { className: "details" }, [date, poll.place].filter(Boolean).join("\n"))];
}

function results(poll, votes) {
  const all = Object.values(votes).sort((a, b) => a.at - b.at);
  const coming = all.filter((v) => v.coming), absent = all.filter((v) => !v.coming);
  const total = people(coming);
  const rows = optionIds(poll).map((id) => {
    const count = people(coming.filter((v) => v.choices?.[id]));
    const fill = el("i");
    fill.style.width = `${total ? (count / total) * 100 : 0}%`;
    return el("div", { className: "result" },
      el("div", { className: "result-head" }, el("span", { textContent: poll.options[id] }), el("b", { textContent: count })),
      el("div", { className: "bar" }, fill));
  });
  return [el("h2", { textContent: `Potvrzená účast: ${plural(total, "člověk", "lidé", "lidí")}` }), ...rows,
    el("p", {}, el("b", { textContent: "Těší se: " }), nameList(coming) || "zatím nikdo"),
    absent.length > 0 && el("p", { className: "muted" }, "Nepřijdou: ", nameList(absent))].filter(Boolean);
}

function voteForm(id, poll, mine, reload) {
  const [name, nameField] = field("Jméno a příjmení", {
    maxLength: 40, autocomplete: "name", value: mine?.name || localStorage.getItem("voteApp.name") || "",
  });
  const radio = (label, checked) => {
    const input = el("input", { type: "radio", name: "coming", checked });
    return [input, el("label", { className: "choice" }, input, el("span", { textContent: label }))];
  };
  const [yes, yesLabel] = radio("Přijdu", mine?.coming === true);
  const [no, noLabel] = radio("Nemůžu přijít", mine?.coming === false);
  const [count, countField] = field("Kolik vás přijde (včetně tebe)", { type: "number", min: 1, max: 20, value: mine?.count || 1 });
  const boxes = optionIds(poll).map((o) =>
    el("input", { type: "checkbox", value: o, checked: mine?.coming ? Boolean(mine.choices?.[o]) : true }));
  const details = el("div", { hidden: !yes.checked }, countField,
    el("p", { className: "muted", textContent: "Čeho se zúčastníš" }),
    boxes.map((b) => el("label", { className: "choice" }, b, el("span", { textContent: poll.options[b.value] }))));
  yes.onchange = no.onchange = () => { details.hidden = !yes.checked; };

  const error = el("p", { className: "error" });
  error.setAttribute("role", "alert");
  const submit = el("button", { className: "primary", textContent: mine ? "Změnit odpověď" : "Odeslat odpověď" });
  const form = el("form", { noValidate: true }, nameField, el("div", { className: "two" }, yesLabel, noLabel), details,
    el("p", { className: "muted", textContent: "Tvoje jméno a odpověď uvidí i ostatní hosté." }), submit, error);
  form.onsubmit = (e) => {
    e.preventDefault();
    busy(submit, error, async () => {
      const chosen = boxes.filter((b) => b.checked).map((b) => [b.value, true]);
      const n = Number(count.value);
      if (!name.value.trim()) throw new AppError("Napiš svoje jméno.");
      if (!yes.checked && !no.checked) throw new AppError("Vyber, jestli přijdeš.");
      if (yes.checked && !(Number.isInteger(n) && n >= 1 && n <= 20)) throw new AppError("Počet osob musí být od 1 do 20.");
      if (yes.checked && !chosen.length) throw new AppError("Označ aspoň jednu část dne.");
      await backend.vote(id, {
        name: name.value.trim(), coming: yes.checked, count: yes.checked ? n : 1,
        choices: yes.checked ? Object.fromEntries(chosen) : {},
      });
      localStorage.setItem("voteApp.name", name.value.trim());
      toast("Díky, odpověď je uložená");
      await reload();
    });
  };
  return form;
}

function shareCard(poll) {
  const url = location.href;
  const qr = qrCanvas(url);
  qr.className = "qr";
  qr.setAttribute("role", "img");
  qr.setAttribute("aria-label", "QR kód s odkazem na pozvánku");
  return el("section", { className: "card" }, el("h2", { textContent: "Poslat pozvánku" }),
    el("div", { className: "buttons" },
      navigator.share && el("button", { textContent: "Sdílet odkaz", onclick: () =>
        navigator.share({ title: poll.title, url }).catch(() => {}) }),
      el("button", { textContent: "Kopírovat odkaz", onclick: async () => {
        try { await navigator.clipboard.writeText(url); toast("Odkaz je zkopírovaný"); }
        catch { prompt("Zkopíruj odkaz:", url); }
      } })), qr);
}

function ownerCard(id, poll, reload) {
  const error = el("p", { className: "error" });
  error.setAttribute("role", "alert");
  return el("section", { className: "card" }, el("h2", { textContent: "Správa" }),
    el("div", { className: "buttons" },
      el("button", { textContent: poll.open ? "Ukončit potvrzování" : "Znovu otevřít", onclick: (e) =>
        busy(e.currentTarget, error, async () => { await backend.setOpen(id, !poll.open); await reload(); }) }),
      el("button", { className: "danger", textContent: "Smazat", onclick: (e) => {
        if (!confirm("Smazat pozvánku i všechny odpovědi? Nejde to vrátit.")) return;
        busy(e.currentTarget, error, async () => {
          await backend.removePoll(id);
          forget(id);
          location.hash = "#/";
        });
      } })), error);
}

async function showPoll(id, current) {
  const [uid, poll, votes] = await Promise.all([backend.uid(), backend.getPoll(id), backend.getVotes(id)]);
  if (current !== view) return;
  clearTimeout(timer);
  if (!poll) {
    forget(id);
    app.replaceChildren(el("section", { className: "card" }, el("h1", { textContent: "Pozvánka neexistuje" }),
      el("p", { textContent: "Odkaz je chybný, nebo byla pozvánka smazána." }), el("a", { href: "#/", textContent: "Na úvod" })));
    return;
  }
  remember(id, poll.title);
  const mine = votes[uid], isOwner = poll.owner === uid;
  const reload = () => showPoll(id, current);
  const showResults = Boolean(mine) || isOwner || !poll.open;
  const resultCard = el("section", { className: "card" }, results(poll, votes));
  app.replaceChildren(...[
    el("section", { className: "card" }, invitation(poll),
      poll.open ? voteForm(id, poll, mine, reload) : el("p", { textContent: "Potvrzování účasti už skončilo." })),
    showResults && resultCard, shareCard(poll), isOwner && ownerCard(id, poll, reload),
  ].filter(Boolean));

  // Průběžně obnovujeme jen výsledky, aby se nesmazal rozepsaný formulář.
  const tick = async () => {
    if (!document.hidden) {
      try {
        const [p, v] = await Promise.all([backend.getPoll(id), backend.getVotes(id)]);
        if (current !== view || !resultCard.isConnected && showResults) return;
        if (!p || p.open !== poll.open) return void reload().catch((e) => toast(message(e)));
        resultCard.replaceChildren(...results(p, v));
      } catch { /* výpadek sítě: zkusíme to při dalším obnovení */ }
    }
    if (current === view) { clearTimeout(timer); timer = setTimeout(tick, REFRESH_MS); }
  };
  timer = setTimeout(tick, REFRESH_MS);
}

async function route() {
  const current = ++view;
  clearTimeout(timer);
  window.scrollTo(0, 0);
  const id = location.hash.match(/^#\/p\/([a-z0-9]{6,40})$/)?.[1];
  if (!id) return showHome();
  app.replaceChildren(el("p", { className: "muted", textContent: "Načítám…" }));
  try {
    await showPoll(id, current);
  } catch (e) {
    if (current !== view) return;
    app.replaceChildren(el("section", { className: "card" }, el("p", { textContent: message(e) }),
      el("button", { textContent: "Zkusit znovu", onclick: route })));
  }
}

document.getElementById("demo").hidden = !isDemo;
window.addEventListener("hashchange", route);
route();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
