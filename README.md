# MPC-BEZ Quiz

Responzivní studijní aplikace pro přípravu na závěrečný test z Bezpečnosti zařízení (MPC-BEZ) a odbornou způsobilost elektrotechnika podle § 6 NV č. 194/2022 Sb. React, TypeScript, Vite, Tailwind CSS a Lucide. Bez backendu, registrace a externích služeb za běhu.

## Spuštění

Node.js 22.16 nebo novější (řada 22 LTS), npm:

```sh
npm ci
npm run dev
```

Aplikace běží na http://127.0.0.1:5173. Pro ověření produkční verze spusťte `npm run build` a `npm run preview`. Složku `dist` lze nahrát na libovolný statický hosting; relativní cesty fungují i v podadresáři GitHub Pages. Neotevírejte HTML dvojklikem přes file://.

## Závěrečný test nanečisto

Simulace losuje **60 unikátních otázek na 60 minut**, z toho 40 z nové banky a 20 z výběru doložených položek původního KT. V každé otázce je jedna správná možnost. Mezi otázkami lze přecházet a volby měnit až do odevzdání nebo vypršení limitu. Během pokusu se ukládají rozepsané volby. Po ukončení se hodnotí celý test včetně vynechaných otázek: správná odpověď je za bod, chybná nebo vynechaná za nulu.

Nová banka obsahuje **84 autorských otázek** s vysvětlením a odkazem na veřejný zdroj. [Databáze](src/data/final-questions.json) · [zdroje a kvóty](src/data/final-bank.ts).

| Téma nové části | V bance | V pokusu |
| --- | ---: | ---: |
| Odborná způsobilost a § 6 | 14 | 8 |
| Ochrana před úrazem | 12 | 6 |
| Sítě, krytí a značení | 12 | 5 |
| Bezpečná práce a revize | 10 | 5 |
| První pomoc | 10 | 6 |
| Požár, blesk a přepětí | 8 | 4 |
| Zdravotnická zařízení | 10 | 4 |
| Obvody a výpočty | 8 | 2 |

Poměr 40 nových ku 20 původním a rozložení témat jsou nastavení simulace. Přesný výběr pro školní ZT není doložen. Cíl 48/60 odpovídá 80 % bodů ze ZT. Získání dokladu podle § 6 má podle VUT i další podmínky, včetně výsledku KT a zkoušky před komisí. [Detail předmětu VUT](https://www.vut.cz/studenti/predmety/detail/304596) · [NV č. 194/2022 Sb., § 6 a § 9](https://e-sbirka.gov.cz/sb/2022/194).

**Rozšířená simulace ZT** je druhá varianta na 60 otázek a 60 minut. Losuje 30 otázek z doplňkové sady, 20 z autorské banky ZT a 10 z doložených otázek KT. Kvóty pokrývají všech pět témat doplňkové sady a zachovávají v pokusu například první pomoc. Doplňková sada má 49 otázek s vysvětleními a veřejnými zdroji. Pokrývá podmínky odpojení v TN a TT, ochranu před úrazem, zdravotnické instalace a přístroje, bezpečnou práci a vlivy prostředí. [Doplňková banka](src/data/supplement-questions.json) · [zdroje a kvóty](src/data/supplement-bank.ts).

Další veřejné procvičování nabízí [SOHE · cvičný test § 6 a § 7](https://www.sohe.cz/skoleni-elektro/priprava-paragraf-6/) a [ČČK · kvíz z první pomoci](https://www.cervenykriz.eu/kviz-znalosti-prvni-pomoci/noviny-cck). Pro průběžné studium lze použít [pracovní sešit VUT](https://www.utee.fekt.vut.cz/sites/default/files/BEZ_Pracovni-sesit.pdf) a [standardy první pomoci ČČK](https://www.cervenykriz.eu/standardy-poskytovani-pp).

## Funkce

- Kompletní test všech 62 otázek KT, výběr pevné skupiny, vlastního intervalu či tématu, problémové otázky a náhodný test (10, 20, 30, 60 nebo všechny).
- Režim **Nové otázky ZT** pro procvičení všech 84 autorských otázek nebo vybraného tématu z této sady.
- Režim **Doplňková sada** pro všech 49 doplněných otázek. Sadu lze zobrazit i samostatně v přehledu otázek.
- V dialogu **Výběr skupiny** lze přepnout mezi původní sadou KT a novou sadou ZT a v ní vybrat pevnou skupinu, vlastní interval nebo téma.
- Promíchané odpovědi se stabilními ID, volitelné pořadí otázek, okamžité nebo závěrečné vyhodnocení.
- Vlastní náhodný test s volitelným časovým limitem. Čas běží i po zavření stránky; po vypršení se test vyhodnotí. Nezodpovězené otázky se uvádějí zvlášť, úspěšnost je podíl správných mezi hodnocenými odpověďmi, nikoli pravidlo pro udělení zápočtu.
- Automatické ukládání odpovědí, postupu, historie, nastavení, rozpracovaného testu a lokálních úprav klíče do localStorage.
- Procvičování chyb, ručně označených a splatných otázek. Po chybě opakování za 10 minut, po správných odpovědích intervaly 1, 3, 7, 14 a 30 dní. Zvládnutí vyžaduje tři po sobě správné odpovědi a tři různé kalendářní dny (UTC).
- Přehled se všemi odpověďmi, vyhledáváním, filtry a editorem lokálního klíče.
- Výsledky včetně historie, grafu posledních 14 testů, skupin a nejčastějších chyb. Opakované odpovědi jsou odděleny od unikátních otázek.
- JSON export/import postupu s kontrolou verze a struktury, export kompletní aktuální databáze, reset s potvrzením.
- Tmavý a světlý režim (na telefonu v Nastavení), klávesy 1–3 a Enter, dialogy s uzavřeným cyklem fokusu a Escape, omezení animací podle systému.

## Klíč 62 původních otázek KT

U všech 62 otázek z původního PDF boduje aplikace první možnost původního zadání (ID `1`). Řídí se jejím ID a při každém pokusu možnosti promíchá. Tohle je tréninkový klíč podle zkušenosti s KT. Nová autorská banka má vlastní klíč.

[Primární databáze](src/data/MPC-BEZ_otazky_klic.json) zachovává texty a ID otázek i možností. Odborné posouzení z 10. 11. zůstává dostupné jako [přehled výhrad a zdrojů](docs/kontrola-2026-11-10.md) a [strojový záznam](src/data/review-2026-11-10.json). V nových pokusech se všech sedm tehdy nehodnocených otázek (7, 20, 37, 41, 59, 60, 62) boduje podle prvního ID stejně jako zbytek KT. Výhrady k historickým formulacím zůstávají v rozboru.

Nové pokusy používají revizi KT z 29. 11. 2026. Rozpracované pokusy i historie zachovávají klíč z okamžiku zahájení. Lokální úpravy KT z dřívějška zůstávají v záloze postupu. Nové pokusy používají jednotný klíč KT. Editor pro vlastní procvičování autorských otázek zůstává k dispozici.

[questions.json](src/data/questions.json) slouží pro témata a migraci starých dat. [Kontrola z 8. 11.](docs/kontrola-otazek.md) a [původní poznámky](docs/MPC-BEZ_otazky_klic.md) popisují dřívější stav.

## Data a zálohy

Postup je nadále v klíči `mpc-bez-v1`, struktura má verzi 2. Původní verze 1 se při načtení či importu automaticky převede: ID otázek q1–q62 na bez-01–bez-62 a možnosti a/b/c na 1/2/3. Statistiky, označení obtížnosti, pořadí rozpracovaného testu, historie i lokální změny zůstanou zachované; staré výsledky se nepřepočítávají. Vymazání dat webu nebo anonymního profilu jej odstraní. Každý prohlížeč i doména mají vlastní postup; pro přenos použijte Nastavení → Exportovat/Importovat postup. Import nahrazuje dosavadní data až po potvrzení. Reset statistiky zachová klíč a nastavení. Při chybě ukládání se zobrazí upozornění; použijte export. Nečitelné původní uložené údaje se automaticky nepřepisují.

## Testy

```sh
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

Jednotkové testy ověřují všech 62 záznamů, integritu odpovědí, přesnou shodu s dodaným JSONem, migraci starých dat, opravu klíče na libovolné ID, promíchání, dvojklik, průchod testem, statistiky, opakování, nehodnocené otázky, uložení/obnovu, chyby úložiště a validaci importu. Prohlížečové testy ověřují skutečný průchod na desktopu a mobilu, simulaci, časový limit po obnovení, editor, zálohy a rozložení.

## GitHub Pages

Repozitář je určen pro účet `kafcoo`, název `mpc-bez-quiz`. V Settings → Pages nastavte Source na **GitHub Actions**. Workflow [pages.yml](.github/workflows/pages.yml) při každém pushi do `main` spustí jednotkové testy, produkční build a prohlížečové testy na Linuxu a následně publikuje `dist` přes GitHub Pages. Ručně lze nasazení spustit v Actions → Test and deploy to GitHub Pages → Run workflow.

Očekávaná adresa po úspěšném nasazení: https://kafcoo.github.io/mpc-bez-quiz/

Původní PDF, složka `presentation/`, zadání a surová extrakce zůstávají pouze lokálně a nejsou publikovány. Repozitář obsahuje aplikaci s potřebnou databází otázek, testy a dokumentaci. PDF není zdrojem pro nové sestavení aplikace. Přenosné nástroje a přihlašovací stav v `.tools` jsou ignorovány a nepatří do repozitáře.
