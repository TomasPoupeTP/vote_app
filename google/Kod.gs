/**
 * Ukládá odpovědi hostů do tabulky, ke které tento skript patří.
 * Skript smí pracovat jen s touto jednou tabulkou:
 * @OnlyCurrentDoc
 */
const PARTS = ["Obřad", "Hostina", "Večerní zábava"]; // stejné jako v js/config.js
const SHEET = "Odpovědi";
const MAX_ROWS = 1000;

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const a = JSON.parse(e.postData.contents);
    const name = String(a.name || "").trim();
    const coming = a.coming === true;
    const count = coming ? Number(a.count) : 0;
    const parts = Array.isArray(a.parts) ? a.parts : [];
    if (!/^[0-9a-f]{24}$/.test(a.id) || !name || name.length > 60 ||
        (coming && !(Number.isInteger(count) && count >= 1 && count <= 20))) {
      return reply({ ok: false, error: "Odpověď není správně vyplněná." });
    }

    lock.waitLock(20000);
    const sheet = getSheet();
    const last = sheet.getLastRow();
    const idCol = 5 + PARTS.length;
    const ids = last > 2 ? sheet.getRange(3, idCol, last - 2, 1).getValues().map((r) => r[0]) : [];
    const found = ids.indexOf("id-" + a.id);
    if (found < 0 && ids.length >= MAX_ROWS) return reply({ ok: false, error: "Seznam je plný." });

    // Apostrof zajistí, že se jméno začínající třeba "=" uloží jako text, ne jako vzorec.
    const row = [new Date(), "'" + name, coming ? "Ano" : "Ne", count]
      .concat(PARTS.map((p) => (coming && parts.indexOf(p) >= 0 ? count : 0)), ["id-" + a.id]);
    sheet.getRange(found < 0 ? Math.max(last, 2) + 1 : found + 3, 1, 1, row.length).setValues([row]);
    SpreadsheetApp.flush();
    return reply({ ok: true });
  } catch (err) {
    console.error(err);
    return reply({ ok: false, error: "Odpověď se nepodařilo uložit. Zkus to za chvíli." });
  } finally {
    lock.releaseLock();
  }
}

function doGet() {
  return ContentService.createTextOutput("Skript běží. Odpovědi najdeš ve své tabulce.");
}

function reply(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}

function getSheet() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  const existing = book.getSheetByName(SHEET);
  if (existing) return existing;
  const sheet = book.insertSheet(SHEET, 0);
  const head = ["Kdy", "Jméno", "Přijde", "Osob"].concat(PARTS, ["ID"]);
  sheet.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight("bold").setBackground("#E6EDD6");
  sheet.getRange(2, 2).setValue("CELKEM");
  for (let col = 4; col < head.length; col++) {
    const letter = String.fromCharCode(64 + col);
    sheet.getRange(2, col).setFormula("=SUM(" + letter + "3:" + letter + ")");
  }
  sheet.getRange(2, 1, 1, head.length).setFontWeight("bold");
  sheet.setFrozenRows(2);
  sheet.hideColumns(head.length);
  return sheet;
}
