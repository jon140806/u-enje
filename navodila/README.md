# Navodila za lokalno učno aplikacijo
To je paket razvojnih navodil, ne že zgrajena aplikacija.

## Začni v VS Code
1. Razširi ZIP. Mapo `navodila` odpri v VS Code ali jo daj v koren praznega projekta.
2. V Codex v VS Code prilepi: **»Preberi navodila/AGENTS.md in vse dokumente, na katere se sklicuje. Naredi delujočo aplikacijo od začetka do konca. Uporabi testne podatke, zaženi neodvisne preglede in popravi napake. Ničesar ne objavi brez moje zahteve.«** Če si odprl neposredno mapo `navodila`, je `AGENTS.md` v korenu.
3. `04-MOJ-UCNI-PROFIL-ZASEBNO.md` daj izvajalcu lokalno. Ne objavljaj ga na GitHubu, prav tako ne PDF-jev, rezultatov ali varnostnih kopij.

## Ko je aplikacija izdelana
- **Windows:** namesti različico Node.js, navedeno v projektu. Kloniraj repo ali uporabi GitHub **Code → Download ZIP**. Odpri koren projekta v VS Code, v terminalu zaženi `npm ci` in nato `npm run dev`. Odpri naslov, ki ga izpiše terminal. Razvojni naslov in objavljena različica imata ločeno shrambo.
- **Telefon:** odpri objavljen naslov GitHub Pages prek HTTPS in dodaj aplikacijo na domači zaslon. Pred prvo uporabo brez interneta počakaj na potrditev »Pripravljeno za uporabo brez povezave«. Na Androidu uporabi Chrome; na iPhonu Safari in »Dodaj na začetni zaslon«. Repo ali ZIP sam po sebi ni zagonski naslov za telefon.
- **Posodobitve:** objava v glavno vejo sproži nov build. Ko telefon odpre aplikacijo z internetom, ta zazna pripravljeno verzijo in ponudi osvežitev po koncu naloge. Ne posodablja se med delom in ne more dobiti popravka brez povezave.
- **Prenos napredka:** izvoz ↔ uvoz zasebne varnostne kopije. Objavljanje kode na GitHubu ne sinhronizira gradiv ali napredka.
