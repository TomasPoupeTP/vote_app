# vote_app

Svatební pozvánka s potvrzením účasti: https://tomaspoupetp.github.io/vote_app/

Host napíše jméno, jestli přijde, v kolika lidech a na které části dne. Odpověď se zapíše
do soukromé Google tabulky. V tomto repozitáři žádné odpovědi nejsou.

## Napojení tabulky (jednou)

1. Na https://sheets.new vytvoř prázdnou tabulku.
2. **Rozšíření → Apps Script**. Smaž, co tam je, vlož celý obsah `google/Kod.gs` a ulož.
3. **Nasadit → Nové nasazení**, typ **Webová aplikace**. Spustit jako: **Já**. Přístup: **Kdokoli**.
4. Povol oprávnění. Google upozorní, že aplikaci neověřil. Je to tvůj vlastní skript,
   pokračuj přes **Rozšířené → Přejít na projekt**.
5. Zkopírovanou adresu (končí na `/exec`) vlož do `js/config.js` jako `scriptUrl`.

Po změně `Kod.gs` zvol **Nasadit → Spravovat nasazení → Upravit → Nová verze**, adresa zůstane stejná.

## Co je dobré vědět

- Jména snoubenců, datum a místo se nastavují v `js/config.js` a jsou veřejné.
- Kdo zná odkaz, může poslat odpověď, ale tabulku nevidí. Jméno se neověřuje.
- Každé odeslání se zapíše na nový řádek, i ze stejného telefonu. Když host odpověď opraví,
  starý řádek smaž, jinak se započítá dvakrát.
- Řádek hosta můžeš v tabulce smazat, součty se přepočítají. První dva řádky nech být.
