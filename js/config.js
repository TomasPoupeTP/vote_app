// Nastavení pozvánky. Všechno v tomto souboru je veřejné.
export const config = {
  // Adresa webové aplikace z Apps Scriptu (končí na /exec). Bez ní se odpovědi neodesílají.
  scriptUrl: "",
  couple: "",  // např. "Anna a Jakub"
  date: "",    // rok-měsíc-den, např. "2027-06-19"
  place: "",   // např. "Zahrada u mlýna"
  // Když části dne změníš, uprav je stejně i v google/Kod.gs.
  parts: ["Obřad", "Hostina", "Večerní zábava"],
};
