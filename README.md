# LEVEL UP

Träning, vanor, mål och kalender i en mobilapp. Ren webbapp utan bygg-steg: bara filer.
Den går att installera på telefonens hemskärm (PWA) och fungerar offline.

## Lägg upp på GitHub

1. Skapa ett nytt repo på github.com (t.ex. `level-up`).
2. Ladda upp alla filer i den här mappen (dra och släpp i webbläsaren, eller med git):

       git init
       git add .
       git commit -m "LEVEL UP"
       git branch -M main
       git remote add origin https://github.com/DITT-NAMN/level-up.git
       git push -u origin main

## Publicera på Vercel (gratis)

1. Gå till vercel.com, logga in med GitHub och välj **Add New > Project**.
2. Välj repot `level-up`. Inga inställningar behövs: Framework Preset = **Other**, lämna build-kommandon tomma.
3. Tryck **Deploy**. Du får en adress som `level-up-xxxx.vercel.app`.
4. Varje gång du ändrar något i GitHub uppdateras appen automatiskt.

Alternativ utan Vercel: **GitHub Pages** (Settings > Pages > Deploy from branch > main). AI-coachen fungerar då inte, men allt annat gör det.

## Installera på telefonen

- iPhone: öppna adressen i Safari > Dela > **Lägg till på hemskärmen**.
- Android: öppna i Chrome > menyn > **Installera app**.

## Konton och inloggning (Supabase)

Appen har inloggning med e-post och lösenord. Varje person ser bara sina egna pass och mål.
1. Skapa ett gratis projekt på supabase.com.
2. Kör texten i `supabase.sql` i **SQL Editor**.
3. Under **Authentication > Sign In / Providers > Email**: slå av *Confirm email* om du vill kunna skapa konto direkt.
4. Lägg Project URL och den publika nyckeln i `config.js`.

## Coach-chatt

Chatten fungerar alltid. Utan AI-nyckel svarar en inbyggd coach (`coach.js`) utifrån din egen data i appen. Lägger du in en nyckel (nedan) får du en riktig AI som kan föra fria samtal.

### Valfritt: riktig AI

Knappen **Chatta med din coach** på Idag-sidan använder `api/chat.js`. Lägg en av nycklarna i Vercel
(Project > Settings > Environment Variables) och gör sedan **Redeploy**:
- `ANTHROPIC_API_KEY` – Claude, betalas per användning (console.anthropic.com).
- `GEMINI_API_KEY` – Google Gemini, har en gratisnivå (aistudio.google.com).

Bara inloggade användare får chatta, max 40 meddelanden per timme och person.

## Viktigt att veta

- **Utan Supabase sparas datan på den enheten.** Med konton sparas den på ditt konto. Använd **Säkerhetskopia** längst ner på Idag-sidan: *Spara kopia* ger en fil, *Återställ från fil* läser in den igen.
  Rensar du webbläsarens data försvinner allt som inte är kopierat.
- **Påminnelser:** en webbapp kan inte skicka riktiga push-notiser utan egen server. Appen visar påminnelser
  när den är öppen, och kalenderhändelser kan exporteras som .ics-fil till telefonens kalender (du godkänner själv).
- **AI-coach (valfri):** fungerar bara om du lägger till en nyckel i Vercel:
  Project > Settings > Environment Variables:
  - `ANTHROPIC_API_KEY` = din nyckel från console.anthropic.com (kostar pengar per användning)
  - `APP_SECRET` = en hemlig kod du hittar på (rekommenderas, annars kan andra använda din nyckel)

  Lägg sedan in koden en gång på telefonen: öppna webbläsarens konsol och kör
  `localStorage.setItem('levelup-secret','din-kod')`. Utan nyckel är coach-kortet bara avstängt.

## Filer

- `index.html` – hela appen
- `shim.js` – anpassar appen för vanlig webbläsare (nedladdning, säkerhetskopia, valfri AI)
- `sw.js` – offline-cache
- `manifest.webmanifest`, `icons/` – gör den installerbar
- `api/ai.js` – valfri serverfunktion för AI-coachen
- `vercel.json` – cache-inställning

## Vill du ha riktiga push-notiser eller App Store?

Nästa steg är att lägga en server bakom (Supabase/Firebase) för konto, synk mellan enheter och push,
eller att paketera appen med Capacitor för App Store och Google Play. Säg till så bygger vi det.

## Tävlingsfliken (Framsteg → 🏆 Tävla)
Kör `supabase-tavling.sql` en gång i Supabase (SQL Editor → New query → Run). Sedan skapar en person en lagkod och de andra skriver in den.
Bara namn, antal träningsdagar och medaljer delas. Aldrig vikter, övningar eller anteckningar.
