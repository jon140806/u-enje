# Navodila za lokalno učno aplikacijo

Uporabnik pošlje gradivo v pogovoru ali ga da v delovno mapo. Izvajalec pripravi snov, naloge, kartice in načrt ter jih priključi lokalni Učnici. Ob odprtju je ocenjevanje pripravljeno. Navodila za zagon so v korenskem README.

## Začni v VS Code
1. Razširi ZIP. Mapo `navodila` odpri v VS Code ali jo daj v koren praznega projekta.
2. V Codex v VS Code prilepi: **»Preberi navodila/AGENTS.md in vse dokumente, na katere se sklicuje. Naredi delujočo aplikacijo od začetka do konca. Uporabi testne podatke, zaženi neodvisne preglede in popravi napake. Ničesar ne objavi brez moje zahteve.«** Če si odprl neposredno mapo `navodila`, je `AGENTS.md` v korenu.
3. `04-MOJ-UCNI-PROFIL-ZASEBNO.md` daj izvajalcu lokalno. Ne objavljaj ga na GitHubu, prav tako ne PDF-jev, rezultatov ali varnostnih kopij.

## Ko je aplikacija izdelana
- **Windows:** namesti različico Node.js, navedeno v projektu. Kloniraj repo ali uporabi GitHub **Code → Download ZIP**. Odpri koren projekta v VS Code, v terminalu zaženi `npm ci` in nato `npm run dev`. Odpri naslov, ki ga izpiše terminal. Razvojni naslov in objavljena različica imata ločeno shrambo.
- **Telefon:** javna statična aplikacija vsebuje programsko ogrodje. Dostava zasebnega učnega paketa na drugo napravo je ločena naloga.
- **Posodobitve:** push v glavno vejo sproži preizkuse. Objava na Pages je ročna iz čistega repozitorija. Aplikacija uporabniku ponudi osvežitev, ko je nova različica pripravljena.
- **Prenos napredka:** uporabi možnost **Varnostna kopija** v nogi aplikacije. Kopija prenaša napredek, osnutke in ponovitve kartic.
