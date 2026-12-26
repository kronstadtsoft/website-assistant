# Aspectul asistentului

Tot ce urmează se găsește în panou, la **Aspect**. Poate fi schimbat de un administrator sau de un proprietar. ([English](look.en.md))

Asistentul arată bine și dacă nu schimbi nimic: îți alegi doar culoarea. Lângă câmpuri vezi ce vor vedea vizitatorii, pe calculator și pe telefon, pe o pagină luminoasă și pe una întunecată. Până nu apeși **Salvează**, nu vede nimeni altcineva.

![Pagina Aspect din panou. În stânga sunt cinci variante de pornire și culorile, în dreapta chatul așa cum îl vor vedea vizitatorii.](images/look.png)

## Ce poți alege

| Parte     | Ce alegi                                                                                                                                           |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Culori    | culoarea principală, fundalul și textul. Luminos, întunecat sau ca pagina. Varianta întunecată se face singură sau o alegi tu                      |
| Text      | unul dintre cele patru fonturi de pe dispozitivul vizitatorului sau fontul tău, fișier WOFF2 de cel mult 300 KB. Mărimea, între 14 și 20 de pixeli |
| Fereastra | rotunjirea, lățimea, înălțimea, culoarea părții de sus, logo-ul, întrebările ca titluri sau în bule                                                |
| Butonul   | cu text, rotund sau deloc. Una dintre cele patru pictograme sau imaginea ta. Colțul și distanța față de el                                         |
| Cuvinte   | textul butonului și al câmpului pentru întrebare, în fiecare limbă, la **Setări**                                                                  |
| CSS       | orice nu are un câmp al lui                                                                                                                        |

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

## Un buton al site-ului

La forma butonului alege **Fără** și pune `data-assistant-open` pe orice buton sau link din site. Merge și dacă pagina îl adaugă mai târziu, și alături de butonul nostru.

```html
<button type="button" data-assistant-open>Întreabă-ne</button>
```

## Altfel pe o singură pagină

Acestea se scriu în codul de pe site, pe eticheta `script`, și au întâietate față de panou:

| Atribut                          | Ce face                                        |
| -------------------------------- | ---------------------------------------------- |
| `data-theme="dark"`              | `light` (luminos) sau `dark` (întunecat)       |
| `data-offset-x`, `data-offset-y` | distanța față de colț, în pixeli, cel mult 400 |
| `data-locale="en"`               | limba. Fără el, este limba paginii             |

## CSS propriu

Regulile tale vin după ale noastre, deci câștigă fără `!important`. Se aplică în chat și pe buton.

- **În chat:** `.chat` `.header` `.logo` `.title` `.tool` `.menu` `.log` `.intro` `.suggestions` `.suggestion` `.turn` `.question` `.answer` `.waiting` `.sources` `.source` `.rating` `.contacts` `.form` `.field` `.send`
- **Pe site:** `.button`, și `.button.round`, apoi `.window`

Numele acestea rămân la fel de la o versiune la alta. Culorile și mărimile alese de tine sunt variabile: `--accent`, `--on` (textul de pe culoarea principală), `--paper`, `--shade`, `--press`, `--edge`, `--ink`, `--soft`, `--wrong`, `--round`, `--font`.

```css
.button {
  box-shadow: none;
}
.answer {
  border-inline-start: 3px solid var(--accent);
}
```

În chat, o regulă nu poate încărca nimic de pe alt site. Fonturile și imaginile se încarcă din panou.
