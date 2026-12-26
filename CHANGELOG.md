# Changelog

## 0.4.0

- **A new standard look.** The welcome is lit in the colour of your site, for any colour, and the text on it can always be read. The chat brings its own font, Figtree, so it looks the same on every device.
- **Motion that shows what happens.** The button grows into the window and the window goes back into it, a question goes from where it was asked to its place, and the answer opens under it. Whoever asked their device for less motion gets none.
- **The chat can be a part of a page,** with `<website-assistant></website-assistant>`. [How to embed it](docs/look.en.md#in-a-page)
- **Your own buttons and forms can ask a question,** with the attribute `data-assistant-ask`.
- The greeting can be changed in each language.
- While the keyboard of a phone is open, the whole chat stays in sight, from its title to the field.
- An assistant that you have keeps its look. Choose **Standard** under **Look** to give it the new one. It keeps your colour, logo and font.

## 0.3.0

- **The assistant looks like your site.** A new page in the panel, **Look**, has colours for light and dark, fonts, the logo, the shape and size of the window, the button and your own CSS. A live preview shows the real chat before you save. [What you can change](docs/look.en.md)
- **A look can be used again:** start from one of five, copy it from another assistant, or take it to another installation as a file.
- **A button of your own website can open the chat,** with the attribute `data-assistant-open`.
- The text of the button and of the field for the question can be changed in each language.
- The colour and the corner that you chose before stay as they were.
- On a phone, no dark frame stands around the conversation any more when the chat opens.

## 0.2.0

- **The assistant reads websites that show their text only with JavaScript**, such as shops that load their products with it. It opens these pages in a browser at Cloudflare, by itself. [How it works](docs/architecture.md#reading-the-website), and [what it costs](docs/operating.md#settings).
- A price on a button is read too, such as "from 28 lei" on the button that adds to the cart.
- A page is read also when a window lies over it, such as one about cookies, and when it brings up to 5 MB of code.

## 0.1.1

- In the open chat, programs can see that an AI wrote an answer. [What the mark covers](docs/architecture.md#privacy-and-eu-rules).
- The documents say what the product does and what the EU rules mean for it.

## 0.1.0

The first release. [How good the answers are](packages/evals/RESULTS.md) was measured before it.

- **Chat** for any website, with one line of code. In Romanian and English, on phones and computers, and with a label that says it is an AI.
- **Answers** only from the pages of the website and from texts of the team, with the source. When there is none, it offers the contacts of the team.
- **Panel** for the team: texts with versions, the website, conversations, spending with limits, alerts, people with four roles, history, backups.
- **Models** of Claude, OpenAI and Mistral, with your own key.
- **Runs on Cloudflare** in your own account. One command installs and upgrades it. The database and the files are in the EU; [what can run elsewhere](docs/architecture.md#privacy-and-eu-rules).
