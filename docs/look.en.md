# The look of the assistant

Everything here is under **Look** in the panel, and an administrator or an owner can change it. ([Română](look.ro.md))

The assistant looks good without any change: you only choose your colour. The page shows beside the fields what visitors will see, on a computer and a phone, on a light and a dark page. Nobody else sees it before you press **Save**.

![The page Look in the panel. On the left are five looks to start from and the colours, on the right the chat as visitors will see it.](images/look.png)

## What you can choose

| Part    | Choices                                                                                                                  |
| ------- | ------------------------------------------------------------------------------------------------------------------------ |
| Colours | accent, background and text. Light, dark, or like the page. The dark version is made by itself, or you choose it         |
| Text    | one of four fonts of the visitor's device, or your own as a WOFF2 file of at most 300 KB. The size, from 14 to 20 pixels |
| Window  | roundness, width, height, the colour of the top, your logo, and questions as headings or in bubbles                      |
| Button  | with text, round, or none. One of four icons or your own picture. The corner, and the distance from it                   |
| Words   | the text of the button and of the field for the question, in each language, under **Settings**                           |
| CSS     | whatever has no field                                                                                                    |

- Text that nobody could read on its background cannot be saved.
- The notice that visitors talk to an AI has to stay, because EU law asks for it. The usual ways to hide it with CSS do nothing.
- The button on the website shows your own font only when the website has a font with the same name. Otherwise every visitor would have to load it with each page.
- A logo can be any picture. The panel makes it a small PNG.

## Use a look again

- **Start from** has five looks. They keep your accent colour, logo, own font, place on the page and CSS, and set everything else.
- **Copy the look of another assistant** takes everything from another site of the same installation.
- **Download as a file** and **Load from a file** take it to another installation. Pictures and fonts are in the file.

You can also write such a file yourself. What you leave out has its default:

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

All names and limits are in [look.ts](../packages/core/src/look/look.ts) and [choices.ts](../packages/core/src/look/choices.ts).

## A button of your own

Choose **None** as the shape of the button, and put `data-assistant-open` on any button or link of the website. It works also when the page adds it later, and beside our own button.

```html
<button type="button" data-assistant-open>Ask us</button>
```

## Differences on one page

These go on the script tag, and they come before what the panel says:

| Attribute                        | What it does                                       |
| -------------------------------- | -------------------------------------------------- |
| `data-theme="dark"`              | `light` or `dark`                                  |
| `data-offset-x`, `data-offset-y` | the distance from the corner, in pixels, up to 400 |
| `data-locale="en"`               | the language. Otherwise it is that of the page     |

## Your own CSS

Your rules come after ours, so they win without `!important`. They count in the chat and for the button.

- **In the chat:** `.chat` `.header` `.logo` `.title` `.tool` `.menu` `.log` `.intro` `.suggestions` `.suggestion` `.turn` `.question` `.answer` `.waiting` `.sources` `.source` `.rating` `.contacts` `.form` `.field` `.send`
- **On the website:** `.button`, also `.button.round`, and `.window`

These names stay the same from one version to the next. The colours and sizes that you chose are variables: `--accent`, `--on` (text on the accent), `--paper`, `--shade`, `--press`, `--edge`, `--ink`, `--soft`, `--wrong`, `--round`, `--font`.

```css
.button {
  box-shadow: none;
}
.answer {
  border-inline-start: 3px solid var(--accent);
}
```

In the chat, a rule cannot load anything from another website. Upload fonts and pictures in the panel instead.
