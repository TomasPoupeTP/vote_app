# vote_app

Potvrzení účasti na svatbě: host otevře odkaz nebo načte QR kód, napíše jméno a odpoví, jestli přijde,
v kolika lidech a na které části dne. Jména a datum svatby jsou jen v databázi, ne v tomto repozitáři.
Čisté HTML/CSS/JS bez sestavování. Odpovědi jsou ve Firebase Realtime Database.

## Nastavení databáze (jednou)

1. Na https://console.firebase.google.com vytvoř projekt (bezplatný tarif Spark, Analytics netřeba).
2. **Authentication → Sign-in method**: zapni **Anonymous**.
3. **Realtime Database → Create Database**: umístění Belgium (europe-west1), režim *locked mode*.
4. Na kartě **Rules** nahraď obsah souborem `database.rules.json` a dej **Publish**.
5. **Project settings → General → Your apps**: přidej webovou aplikaci (`</>`).
6. Do `js/config.js` zkopíruj `apiKey` a `databaseURL`. Když `databaseURL` ve výpisu chybí,
   najdeš ji nahoře na stránce Realtime Database.

Bez těchto údajů běží aplikace ve zkušebním režimu a odpovědi zůstávají v zařízení.

## Zveřejnění

Na GitHubu **Settings → Pages → Deploy from a branch**, větev `main`, složka `/ (root)`.
Adresa: https://tomaspoupetp.github.io/vote_app/

## Co je dobré vědět

- Kdo zná odkaz na pozvánku, může odpovědět a vidí jména i odpovědi ostatních.
- Jedna odpověď platí na prohlížeč a jde změnit. Jméno se neověřuje.
- Ukončit nebo smazat pozvánku jde jen z prohlížeče, ve kterém vznikla. Smazáním dat prohlížeče
  o tuto možnost přijdeš.
