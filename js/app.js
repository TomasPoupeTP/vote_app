import { config } from "./config.js";

const KEY = "svatba.odpoved";
const app = document.getElementById("app");

class AppError extends Error {}

// Text vždy vkládáme jako textové uzly, takže ho prohlížeč nikdy nevykoná jako HTML.
function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.flat().filter((c) => c != null && c !== false && c !== ""));
  return node;
}
function field(label, props) {
  const input = el("input", { type: "text", ...props });
  return [input, el("label", { className: "field" }, label, input)];
}
function radio(label, checked) {
  const input = el("input", { type: "radio", name: "coming", checked });
  return [input, el("label", { className: "choice" }, input, el("span", { textContent: label }))];
}

const load = () => {
  try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; }
};

async function send(answer) {
  if (!config.scriptUrl) throw new AppError("Odesílání ještě není zapojené. Zkus to prosím později.");
  let body;
  try {
    // text/plain: Apps Script neumí odpovědět na kontrolní dotaz CORS, který by jiný typ vyvolal.
    const res = await fetch(config.scriptUrl, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(answer),
    });
    body = await res.json();
  } catch {
    throw new AppError("Odpověď se nepodařilo odeslat. Zkontroluj internet a zkus to znovu.");
  }
  if (!body.ok) throw new AppError(body.error || "Odpověď se nepodařilo uložit. Zkus to za chvíli.");
}

function invitation(answered) {
  const date = config.date && new Date(`${config.date}T12:00`).toLocaleDateString("cs-CZ",
    { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const details = [date, config.time, config.place].filter(Boolean).join("\n");
  return [
    config.couple && el("p", { className: "kicker", textContent: "Zveme vás na svatbu" }),
    el("h1", { textContent: config.couple || "Zveme vás na svatbu" }),
    details && el("p", { className: "details", textContent: details }),
    !answered && config.note && el("p", { textContent: config.note }),
  ];
}

function showForm(mine) {
  const [name, nameField] = field("Jméno a příjmení", { maxLength: 60, autocomplete: "name", value: mine?.name || "" });
  const [yes, yesLabel] = radio("Přijdu", mine?.coming === true);
  const [no, noLabel] = radio("Nemůžu přijít", mine?.coming === false);
  const [count, countField] = field("Kolik vás přijde (včetně tebe)", { type: "number", min: 1, max: 20, value: mine?.count || 1 });
  const boxes = config.parts.map((p) =>
    el("input", { type: "checkbox", value: p, checked: mine?.coming ? mine.parts.includes(p) : true }));
  const details = el("div", { hidden: !yes.checked }, countField,
    el("p", { className: "muted", textContent: "Čeho se zúčastníš" }),
    boxes.map((b) => el("label", { className: "choice" }, b, el("span", { textContent: b.value }))));
  yes.onchange = no.onchange = () => { details.hidden = !yes.checked; };

  const error = el("p", { className: "error" });
  error.setAttribute("role", "alert");
  const submit = el("button", { className: "primary", textContent: "Odeslat odpověď" });
  const form = el("form", { noValidate: true }, nameField, el("div", { className: "two" }, yesLabel, noLabel), details,
    el("p", { className: "muted", textContent: "Odpověď uvidí jen ti, kdo tě zvou." }), submit, error);

  form.onsubmit = async (e) => {
    e.preventDefault();
    error.textContent = "";
    submit.disabled = true;
    submit.textContent = "Odesílám…";
    try {
      const coming = yes.checked, n = Number(count.value);
      const parts = boxes.filter((b) => b.checked).map((b) => b.value);
      if (!name.value.trim()) throw new AppError("Napiš svoje jméno.");
      if (!yes.checked && !no.checked) throw new AppError("Vyber, jestli přijdeš.");
      if (coming && !(Number.isInteger(n) && n >= 1 && n <= 20)) throw new AppError("Počet osob musí být od 1 do 20.");
      if (coming && !parts.length) throw new AppError("Označ aspoň jednu část dne.");
      const answer = {
        // Podle id tabulka pozná změnu odpovědi a přepíše původní řádek.
        id: mine?.id || Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, "0")).join(""),
        name: name.value.trim(), coming, count: coming ? n : 0, parts: coming ? parts : [],
      };
      mine = answer; // při opakování po výpadku použijeme stejné id, aby nevznikl druhý řádek
      await send(answer);
      localStorage.setItem(KEY, JSON.stringify(answer));
      showThanks(answer);
    } catch (e) {
      if (!(e instanceof AppError)) console.error(e);
      error.textContent = e instanceof AppError ? e.message : "Něco se pokazilo. Zkus to znovu.";
    } finally {
      submit.disabled = false;
      submit.textContent = "Odeslat odpověď";
    }
  };
  app.replaceChildren(el("section", { className: "card" }, invitation(), form));
}

function showThanks(answer) {
  const people = answer.count === 1 ? "1 člověk" : `${answer.count} ${answer.count < 5 ? "lidé" : "lidí"}`;
  app.replaceChildren(el("section", { className: "card" }, invitation(true),
    el("h2", { textContent: answer.coming ? "Díky, těšíme se!" : "Díky za odpověď, budeš nám chybět." }),
    el("p", { className: "details", textContent: answer.coming
      ? `${answer.name}, ${people}\n${answer.parts.join(", ")}` : answer.name }),
    el("button", { textContent: "Změnit odpověď", onclick: () => showForm(answer) })));
  window.scrollTo(0, 0);
}

document.getElementById("demo").hidden = Boolean(config.scriptUrl);
const saved = load();
if (saved) showThanks(saved); else showForm(null);
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
