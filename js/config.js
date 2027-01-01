// Nastavení pozvánky. Všechno v tomto souboru je veřejné.
export const config = {
  // Adresa webové aplikace z Apps Scriptu (končí na /exec). Bez ní se odpovědi neodesílají.
  scriptUrl: "https://script.google.com/macros/s/AKfycbyN8Jcy_NwaZsvxYmxgkBk8Dr3_28efLD_OYBnhJ53FNX4P4ayzsoFqr2PjU2SE8cqUtA/exec",
  couple: "",  // např. "Anna a Jakub"
  date: "",    // rok-měsíc-den, např. "2027-06-19"
  place: "",   // např. "Zahrada u mlýna"
  // Když části dne změníš, uprav je stejně i v google/Kod.gs.
  parts: ["Obřad", "Hostina", "Večerní zábava"],
};
