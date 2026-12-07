# Učnica

Lokalna učna aplikacija za Windows in telefon. Učenje, napredek in uvožena gradiva so v IndexedDB v izbranem brskalniku.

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

V zasebnem delovnem prostoru je pripravljen paket `local/SE1-Prvi-kolokvij.zip`. V aplikaciji odpri **Strojni elementi → 1. kolokvij → Gradiva → Izberi datoteke**, izberi ZIP in potrdi predogled. Za teorijo odpri **Naloge → Vrsta → Teorija**. **Danes** prikaže predlagani naslednji korak, datum, dnevni čas in razpored. Brez izbranega datuma je privzetih 35 minut na dan. Pod **Obseg za potrditev** so zabeleženi uporabljeni viri obsega in negotovosti.

Šolske PDF-je lahko dodaš ločeno in jih označiš po straneh. Primerljive stare roke označi z isto oznako na vseh kopijah istega roka. Aplikacija ohrani eno kopijo iste datoteke pri posameznem ocenjevanju. Izdelan paket vsebuje uredniško pregledane razlage in naloge. Samodejni uvoz drugega gradiva predlaga osnutek po naslovih in ujemanju izrazov. Skeni brez berljivega besedila so označeni. Za DOCX in PPTX uporabi izvoz v PDF.

Če želiš preveriti delovanje brez zasebnega paketa, v izbirniku ocenjevanja odpri **Demo**. Demo vsebuje izmišljene podatke.

## Telefon in varnostne kopije

Po lastni objavi na HTTPS odpri naslov v Chromu na Androidu ali Safariju na iPhonu, nato uporabi **Namesti aplikacijo** ali **Dodaj na začetni zaslon**. Počakaj na obvestilo **Pripravljeno za uporabo brez povezave**. Prenesi lastni ZIP v telefon in ga izberi v zavihku **Gradiva**. Aktualne različice se ponudijo v vrstici **Posodobi**. Med potrditvijo posodobitve zapri druge zavihke Učnice.

V **Gradiva → Varnostna kopija** lahko izvoziš napredek, pakete in gradiva, po izbiri brez izvornih datotek. Pri uvozu se pokaže predogled. Podatki se združujejo, dvojniki se preskočijo in konflikti se ohranijo. Varnostna kopija je zasebna. Po izbrisu podatkov brskalnika napredek obnovi iz kopije. Za učenje naprave uporabljajo lastno lokalno shrambo.

## Preizkusi

```powershell
npm test
npm run build
npm run test:browser
```

Brskalniški test privzeto uporabi nameščeni Chrome. Za Edge nastavi `$env:APP_BROWSER='msedge'`. Preizkusi uporabljajo sintetične podatke. Na Windows sta bila preverjena Chrome in Edge Chromium 158, tudi postavitve pri 360 in 390 slikovnih pikah, široka postavitev, tipkovnica in simulacija izgube povezave. Preverjeni so bili uvoz gradiv in paketa, lokalni PDF, osnutek, kartice, varnostna kopija, obnovitev na drugem izvoru ter zavrnitev nepopolne posodobitve. Android in iOS na fizičnih napravah še čakata na preizkus. Shramba ima prvo različico sheme, zato prehod na drugo različico sheme še ni preizkušen.

## GitHub Pages

Workflow je pripravljen. Zasebni delovni repozitorij ima gradiva že v zgodovini Git, zato preverjanje objave zavrne ta repozitorij. Za Pages uporabi nov prazen repozitorij in izvoz samo programske kode.

```powershell
npm run export:source -- C:/pot/do/prazne-mape
```

Po pregledu izvoza v novem repozitoriju v nastavitvah **Pages → Source** izberi **GitHub Actions**. Workflow preveri zgodovino, namesti zaklenjene odvisnosti, požene teste, zgradi in preveri statični artefakt, nato ga objavi. Pri projektnem naslovu sam nastavi osnovno pot. Paket, profil, kopije in izvorna gradiva ostanejo v zasebnem delovnem prostoru.
