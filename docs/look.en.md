# The look of the assistant

Everything here is under **Look** in the panel, and an administrator or an owner can change it. ([Română](look.ro.md))

The assistant looks good without any change: you only choose your colour. The welcome is lit in it, the button grows into the window, a question goes to its place, and the answer opens under it. Whoever asked their device for less motion gets the same chat without it.

The page shows beside the fields what visitors will see, on a computer and a phone, on a light and a dark page. Nobody else sees it before you press **Save**.

![The page Look in the panel. On the left are five looks to start from and the colours, on the right the chat as visitors will see it.](images/look.png)

## What you can choose

| Part    | Choices                                                                                                                                                        |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Colours | accent, background and text. Light, dark, or like the page. The dark version is made by itself, or you choose it                                               |
| Text    | the font Modern, which comes with the chat, one of four of the visitor's device, or your own as a WOFF2 file of at most 300 KB. The size, from 14 to 20 pixels |
| Window  | roundness, width, height, the colour of the top and its lights, your logo, and questions in a bubble or as headings                                            |
| Button  | with text, round, or none. One of four icons or your own picture. The corner, and the distance from it                                                         |
| Words   | the greeting, the text of the button and of the field for the question, in each language, under **Settings**                                                   |
| CSS     | whatever has no field                                                                                                                                          |

- Text that nobody could read on its background cannot be saved.
- The notice that visitors talk to an AI has to stay, because EU law asks for it. The usual ways to hide it with CSS do nothing.
- The button on the website shows your font only when the website has a font with the same name. Otherwise every visitor would have to load it with each page.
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

## In a page

The chat can be a part of a page, such as a page for help. Put this element where it should be. The code from **Settings** has to be on the page too.

```html
<website-assistant></website-assistant>
```

- It fills the width of its place, and is as high as the window. Your own CSS can change both, for example `website-assistant { height: 32rem }`.
- It loads when the visitor comes near it. While the page shows it, there is no button in the corner. While it is hidden, such as in a closed tab, the button is there.
- A page can add and remove it at any time.
- Show one at a time. All of them have the same conversation.

## Your own buttons and forms

They work also when the page adds them later, and beside our own button. To have only yours, choose **None** as the shape of the button.

```html
<!-- Opens the chat. -->
<button type="button" data-assistant-open>Ask us</button>

<!-- Opens it and asks this. -->
<a href="/delivery" data-assistant-ask="How long is delivery?">Delivery</a>

<!-- Opens it and asks what the visitor wrote in the first text field. -->
<form action="/contact" data-assistant-ask>
  <input aria-label="Your question" placeholder="Ask the AI assistant" />
  <button>Ask</button>
</form>
```

When a script of yours stops the form with `preventDefault()`, nothing is asked. So your own checks go on working.

Say near your own form that an AI answers. The chat says it too, but only when it is open.

## Differences on one page

These go on the script tag, and they come before what the panel says:

| Attribute                        | What it does                                       |
| -------------------------------- | -------------------------------------------------- |
| `data-theme="dark"`              | `light` or `dark`                                  |
| `data-offset-x`, `data-offset-y` | the distance from the corner, in pixels, up to 400 |
| `data-locale="en"`               | the language. Otherwise it is that of the page     |

## Your own CSS

Your rules come after ours, so they win without `!important`. They count in the chat and for the button.

- **In the chat:** `.chat` `.header` `.logo` `.title` `.tool` `.menu` `.welcome` `.sheet` `.log` `.intro` `.suggestions` `.suggestion` `.turn` `.question` `.answer` `.waiting` `.sources` `.source` `.rating` `.contacts` `.form` `.field` `.send`
- **On the website:** `.button`, also `.button.round`, `.window`, and `.place` for the chat in a page

These names stay the same from one version to the next. The colours and sizes that you chose are variables: `--accent`, `--on` (text on the accent), `--bright` and `--deep` (the lights on it), `--paper`, `--shade`, `--press`, `--edge`, `--ink`, `--soft`, `--wrong`, `--round`, `--font`.

```css
.button {
  box-shadow: none;
}
.answer {
  border-inline-start: 3px solid var(--accent);
}
```

In the chat, a rule cannot load anything from another website. Upload fonts and pictures in the panel instead.
