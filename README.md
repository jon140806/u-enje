# Učnica

Lokalna učna aplikacija. Pripravljena vsebina in napredek so v IndexedDB v izbranem brskalniku.

## Zagon v Windows

Potrebuješ Node.js 24 LTS (preizkušeno z 24.19.0, dovoljen tudi Node.js 22.13 ali novejši v veji 22).

```powershell
npm ci
npm run dev
```

Odpri naslov, ki ga izpiše Vite. Za nameščanje in preizkus brez povezave zaženi produkcijsko sestavo.

```powershell
npm run build
npm run preview
```

Razvojna in produkcijska naslova imata ločeno shrambo. Ostani na istem naslovu ali prenesi napredek z varnostno kopijo.

## Prvi kolokvij iz Strojnih elementov

Ko odpreš lokalno Učnico, je **Strojni elementi → 1. kolokvij** že pripravljen. **Danes** prikaže naslednji korak in razpored, napredek pa je na vrhu vsakega zaslona. Privzeti dnevni čas je 35 minut. Na dnu strani **Danes** je opisan obseg ocenjevanja.

**Snov** odpre teorijo iz predavanj. Vsako poglavje začne s slikovnim primerom iz prakse in pojasnilom, kaj gledaš. Sledijo označene skice, grafi in pomeni simbolov ob formulah. Oznaka **V starih vprašanjih** pove, kateri deli so se pojavili v arhivu. V Naloge in Kartice vadiš izpitni priklic. Graf in kratek odgovor na kartici se pokažeta po obratu.

### Priprava naslednjih ocenjevanj

Uporabnik pošlje gradivo v pogovoru ali ga da v delovno mapo. Izvajalec pripravi pregledano učno vsebino in jo preveri v delujoči aplikaciji. Paket shrani v `local/` in doda zapis v `local/prepared.json`. Katalog vsebuje seznam `packs` z zapisi `id`, `subjectId`, `assessmentId`, `name` in `file` (ime ZIP-a poleg kataloga). Ohrani ID pri dopolnjevanju iste vsebine. Vite katalog in pakete dostavlja samo krajevnemu brskalniku. Zasebni viri in paketi so zunaj javnega izdelka.

## Telefon in varnostne kopije

Po prvem odprtju lokalnega naslova počakaj na **Pripravljeno za uporabo brez povezave**. Ko je na voljo sprememba aplikacije, se prikaže **Posodobi**. Med potrditvijo zapri druge zavihke Učnice. Statični GitHub Pages vsebuje programsko ogrodje. Dostava zasebnega učnega paketa na telefon zahteva ločeno lokalno namestitev in še ni vzpostavljena.

Možnost **Varnostna kopija** na dnu omogoča izvoz in obnovitev napredka, osnutkov in ponovitev kartic. Ob obnovitvi se pokaže predogled. Podatki se združijo, dvojniki se preskočijo in konflikti se ohranijo. Kopijo hrani zasebno.

## Preizkusi

```powershell
npm test
npm run build
npm run test:browser
```

Brskalniški test privzeto uporabi nameščeni Chrome. Za Edge nastavi `$env:APP_BROWSER='msedge'`. Preizkusi uporabljajo sintetične podatke. Na Windows sta bila preverjena Chrome in Edge, tudi pri širinah 360 in 390 slikovnih pik. Preverjeni so samodejno nalaganje, napredek na vrhu, osnutek, kartice, ponovni zagon brez povezave, obnovitev na drugem izvoru in odsotnost zasebnih datotek v javnem buildu. Fizični Android in iPhone še čakata na preizkus.

## GitHub Pages

Push v glavno vejo požene preizkuse in preveri build. Za Pages uporabi nov prazen repozitorij in izvoz samo programske kode. Obstoječi repozitorij ima gradiva v zgodovini Git, zato preverjanje objave zavrne njegovo zgodovino.

```powershell
npm run export:source -- C:/pot/do/prazne-mape
```

Po pregledu izvoza v novem repozitoriju v nastavitvah **Pages → Source** izberi **GitHub Actions**. Na glavni veji ročno zaženi **Preizkusi in GitHub Pages** in vključi možnost **publish**. Po uspešnih preizkusih workflow preveri zgodovino, zgradi statični artefakt za pravilno osnovno pot in ga objavi. Brez izbire publish se izvede samo preverjanje.
