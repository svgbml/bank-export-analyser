# Bankboekje

Opent een export van je bank, verdeelt je betalingen in categorieën en zoekt je abonnementen en andere vaste betalingen op. Alles gebeurt op je eigen apparaat.

*English: opens an export from your (Dutch) bank, sorts your payments into categories and finds subscriptions, entirely on your own device. Use the English button at the top.*

<!-- screenshots:start -->
<picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/overview-dark.png"><img src="docs/screenshots/overview.png" alt="Een jaar aan verzonnen betalingen in Bankboekje" width="1200"></picture>
<!-- screenshots:end -->

## Gebruiken

1. Download `Bank-Export-Analyser.html` bij [Releases](../../releases/latest).
2. Dubbelklik op het bestand. Het opent in je browser.
3. Download bij je bank je af- en bijschrijvingen, liefst een jaar of langer, en sleep het bestand in het venster.

Installeren is niet nodig. Op het startscherm staat een verzonnen voorbeeld.

## Wat het kan

- Per maand zien wat er binnenkwam en uitging, en per categorie waar het aan opging
- Vaste betalingen vinden: elke week, 4 weken, maand, kwartaal, half jaar of jaar, met de kosten per jaar, de volgende datum, prijsverhogingen en betalingen die lijken te zijn gestopt
- Zelf een andere categorie kiezen; die geldt voor alle betalingen aan die naam, of alleen voor die ene
- Meer bestanden en rekeningen samen openen. Overlap telt één keer mee, en geld naar je eigen rekeningen telt niet als uitgave
- Controleren of het saldo na elke betaling klopt. Zo zie je of er iets ontbreekt of verkeerd is gelezen
- De ingedeelde betalingen opslaan als CSV

## Welke bestanden

| Bestand | Waarop de indeling is gebaseerd |
| --- | --- |
| CAMT.053 (XML, ook in een zip) | de ISO 20022-standaard die alle banken gebruiken |
| ING, CSV | [Dime Duck](https://dimeduck.eu/guides/ing) en een [voorbeeld bij Firefly III](https://github.com/firefly-iii/firefly-iii/issues/3346) |
| ASN en SNS, CSV | [uitleg van SNS](https://www.snsbank.nl/particulier/support/download-tonen-op-pagina/uitleg-van-je-transactieoverzicht-in-mijn-sns.html) |
| Rabobank, CSV | [kolommen in een forumbericht](https://forum.manager.io/t/import-bank-trxs/18089) |
| bunq en Revolut, CSV | beschrijvingen van gebruikers: [bunq](https://github.com/nicolettas-muggelbude/RechnungsFee/issues/466), [Revolut](https://github.com/sp1thas/pennyloom/issues/108) |
| ABN AMRO, TXT of TAB | [beschrijving van StatementBridge](https://www.statementbridge.nl/en/bank-statement-csv-import); de vorm van de omschrijving is niet met een bron gecontroleerd |
| Knab, CSV | niet met een bron gecontroleerd |
| Andere CSV-bestanden | je wijst zelf de kolommen aan |

## Internet en privacy

Je bestanden blijven op je eigen computer. Zodra je een bestand opent, blokkeert de browser elke verbinding. Betalingen worden nooit bewaard.

Wel bewaard, in je browser: de categorieën die je zelf kiest en wat je uit de lijst met vaste betalingen haalt, met de naam van de winkel of persoon. Andere HTML-bestanden die je vanaf je computer opent, kunnen die gegevens in sommige browsers ook lezen. Uitzetten en wissen kan bij *Uitleg*.

Het programma kijkt hoogstens één keer per dag bij GitHub of er een nieuwe versie is; uitzetten kan bij *Uitleg*. Met *Bijwerken* vervangt het zichzelf in Chrome en Edge. In andere browsers download je zo het nieuwe bestand.

## Waar je op moet letten

- Het lezen is getest met verzonnen bestanden in de indeling van elke bank, niet met echte exports. Kijk daarom of er staat dat het saldo klopt.
- De categorie is een schatting op basis van namen en woorden.
- Een vaste betaling wordt gevonden bij minstens 3 betalingen met steeds dezelfde tussentijd, of 2 bij een jaarlijkse betaling. Een nieuw abonnement staat er nog niet bij.
- Abonnementen via PayPal of een creditcard zijn alleen te vinden als de naam in de omschrijving staat.
- Alleen betalingen in euro tellen mee. Het programma meldt hoeveel het er overslaat.
- Getest in Chromium. Niet getest in Firefox en Safari.

## Voor ontwikkelaars

JavaScript in één HTML-bestand, omdat het zonder installatie werkt en de browser zelf internet kan blokkeren. Er zijn geen dependencies. `read.js` leest de bestanden, `calc.js` verdeelt en rekent, `app.js` is de interface, `text.js` bevat de teksten en `example.js` het verzonnen voorbeeld. De bestanden die met `kit` beginnen komen uit [tool-starter](https://github.com/svgbml/tool-starter).

```
node --test             # tests
node build.js           # maakt dist/Bank-Export-Analyser.html
node look.js            # maakt schermafbeeldingen (heeft Playwright nodig)
node check-browser.js   # bedient het programma in een echte browser (heeft Playwright nodig)
```

Een winkel toevoegen: zet de naam bij de juiste categorie in `BRANDS` in `calc.js`.

Nieuwe versie uitbrengen: verhoog `version` in `tool.js` en start bij *Actions* de workflow *Release*. Die maakt de release en zet het programma op de branch `program`, waar de updater kijkt. De updater werkt alleen als de repository openbaar is.

Zet nooit een echte bankexport in deze repository of in een issue.
