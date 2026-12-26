# Aspectul asistentului

Tot ce urmează se găsește în panou, la **Aspect**. Poate fi schimbat de un administrator sau de un proprietar. ([English](look.en.md))

Asistentul arată bine și dacă nu schimbi nimic: îți alegi doar culoarea. Salutul stă pe culoarea ta, luminată, butonul crește și devine fereastra, întrebarea merge la locul ei, iar răspunsul se deschide sub ea. Cine a cerut pe dispozitivul lui mai puțină mișcare primește același chat, fără animații.

Lângă câmpuri vezi ce vor vedea vizitatorii, pe calculator și pe telefon, pe o pagină luminoasă și pe una întunecată. Până nu apeși **Salvează**, nu vede nimeni altcineva.

![Pagina Aspect din panou. În stânga sunt cinci variante de pornire și culorile, în dreapta chatul așa cum îl vor vedea vizitatorii.](images/look.png)

## Ce poți alege

| Parte     | Ce alegi                                                                                                                                                                             |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Culori    | culoarea principală, fundalul și textul. Luminos, întunecat sau ca pagina. Varianta întunecată se face singură sau o alegi tu                                                        |
| Text      | fontul Modern, care vine odată cu chatul, unul dintre cele patru de pe dispozitivul vizitatorului sau fontul tău, fișier WOFF2 de cel mult 300 KB. Mărimea, între 14 și 20 de pixeli |
| Fereastra | rotunjirea, lățimea, înălțimea, culoarea și luminile părții de sus, logo-ul, întrebările într-o bulă sau ca titluri                                                                  |
| Butonul   | cu text, rotund sau deloc. Una dintre cele patru pictograme sau imaginea ta. Colțul și distanța față de el                                                                           |
| Cuvinte   | salutul, textul butonului și al câmpului pentru întrebare, în fiecare limbă, la **Setări**                                                                                           |
| CSS       | orice nu are un câmp al lui                                                                                                                                                          |

- Un text care nu se poate citi pe fundalul lui nu poate fi salvat.
- Anunțul că vizitatorul vorbește cu un AI trebuie să rămână, pentru că îl cere legea europeană. Felurile obișnuite de a-l ascunde cu CSS nu au niciun efect.
- Butonul de pe site apare cu fontul tău doar dacă site-ul are un font cu același nume. Altfel, fiecare vizitator ar trebui să îl încarce odată cu pagina.
- Logo-ul poate fi orice imagine. Panoul face din ea un PNG mic.

## Folosește același aspect și în altă parte

- La **Punct de plecare** sunt cinci variante. Ele păstrează culoarea ta principală, logo-ul, fontul tău, locul din pagină și CSS-ul, și schimbă tot restul.
- **Copiază aspectul altui asistent** ia totul de la alt site din aceeași instalare.
- Cu **Descarcă într-un fișier** și **Încarcă dintr-un fișier** îl duci în altă instalare. Imaginile și fonturile sunt în fișier.

Poți scrie și de mână un astfel de fișier. Ce lipsește rămâne cum este din start:

```json
{
  "websiteAssistantLook": 1,
  "look": {
    "colors": { "accent": "#7a1f3d" },
    "font": "serif",
    "corners": 6,
    "button": { "shape": "round" }
  }
}
```

Toate numele și limitele sunt în [look.ts](../packages/core/src/look/look.ts) și [choices.ts](../packages/core/src/look/choices.ts).

## Într-o pagină

Chatul poate face parte dintr-o pagină, de exemplu din cea de ajutor. Pune acest element acolo unde îl vrei. Pagina trebuie să aibă și codul din **Setări**.

```html
<website-assistant></website-assistant>
```

- Ocupă toată lățimea locului în care stă și este la fel de înalt ca fereastra. Le poți schimba pe amândouă din CSS-ul site-ului, de exemplu `website-assistant { height: 32rem }`.
- Se încarcă atunci când vizitatorul ajunge aproape de el. Cât timp se vede în pagină, butonul din colț nu mai apare. Când e ascuns, de exemplu într-o filă închisă, butonul e la locul lui.
- Pagina îl poate adăuga sau scoate oricând.
- Într-o pagină trebuie să se vadă unul singur. Toate au aceeași conversație.

## Butoanele și formularele site-ului

Merg și dacă pagina le adaugă mai târziu, și alături de butonul nostru. Dacă le vrei doar pe ale tale, alege **Fără** la forma butonului.

```html
<!-- Deschide chatul. -->
<button type="button" data-assistant-open>Întreabă-ne</button>

<!-- Îl deschide și pune întrebarea aceasta. -->
<a href="/livrare" data-assistant-ask="Cât durează livrarea?">Livrarea</a>

<!-- Îl deschide și întreabă ce a scris vizitatorul în primul câmp de text. -->
<form action="/contact" data-assistant-ask>
  <input aria-label="Întrebarea ta" placeholder="Întreabă asistentul AI" />
  <button>Întreabă</button>
</form>
```

Dacă un script de pe site oprește formularul cu `preventDefault()`, nu se întreabă nimic. Verificările tale merg deci mai departe.

Spune lângă formularul tău că răspunde un AI. O spune și chatul, dar abia după ce se deschide.

## Altfel pe o singură pagină

Acestea se scriu în codul de pe site, pe eticheta `script`, și au întâietate față de panou:

| Atribut                          | Ce face                                        |
| -------------------------------- | ---------------------------------------------- |
| `data-theme="dark"`              | `light` (luminos) sau `dark` (întunecat)       |
| `data-offset-x`, `data-offset-y` | distanța față de colț, în pixeli, cel mult 400 |
| `data-locale="en"`               | limba. Fără el, este limba paginii             |

## CSS propriu

Regulile tale vin după ale noastre, deci câștigă fără `!important`. Se aplică în chat și pe buton.

- **În chat:** `.chat` `.header` `.logo` `.title` `.tool` `.menu` `.welcome` `.sheet` `.log` `.intro` `.suggestions` `.suggestion` `.turn` `.question` `.answer` `.waiting` `.sources` `.source` `.rating` `.contacts` `.form` `.field` `.send`
- **Pe site:** `.button`, și `.button.round`, `.window`, iar pentru chatul dintr-o pagină `.place`

Numele acestea rămân la fel de la o versiune la alta. Culorile și mărimile alese de tine sunt variabile: `--accent`, `--on` (textul de pe culoarea principală), `--bright` și `--deep` (luminile de pe ea), `--paper`, `--shade`, `--press`, `--edge`, `--ink`, `--soft`, `--wrong`, `--round`, `--font`.

```css
.button {
  box-shadow: none;
}
.answer {
  border-inline-start: 3px solid var(--accent);
}
```

În chat, o regulă nu poate încărca nimic de pe alt site. Fonturile și imaginile se încarcă din panou.
