// What the website itself can put on its pages to open the chat. It works also when a page adds it later.

/** On a button or a link: opens the chat, or opens it and asks what the attribute says. */
const BUTTON = '[data-assistant-open],[data-assistant-ask]:not(form)';
/** On a form: asks what the visitor wrote in its first field for text. */
const FORM = 'form[data-assistant-ask]';
const FIELD = 'input:not([type]),input[type=text],input[type=search],textarea';

type Open = (from: HTMLElement | null, question: string) => void;

/** Returns what stops it. */
export function listenToPage(open: Open): () => void {
  function pressed(event: MouseEvent): void {
    const { target } = event;
    const own = target instanceof Element ? target.closest<HTMLElement>(BUTTON) : null;
    if (own && !isForNewTab(own, event)) {
      event.preventDefault();
      open(own, own.dataset['assistantAsk'] ?? '');
    }
  }
  function sent(event: SubmitEvent): void {
    const { target: form, submitter } = event;
    // The page can have found a mistake in it, or have sent it already.
    if (form instanceof HTMLFormElement && form.matches(FORM) && !event.defaultPrevented) {
      event.preventDefault();
      const field = form.querySelector<HTMLInputElement>(FIELD);
      open(submitter ?? field, field?.value ?? '');
      if (field) {
        field.value = '';
      }
    }
  }
  document.addEventListener('click', pressed);
  document.addEventListener('submit', sent);
  return () => {
    document.removeEventListener('click', pressed);
    document.removeEventListener('submit', sent);
  };
}

/** Or for a new window, or to save it. A link stays a link for whoever wants one. */
function isForNewTab(
  own: HTMLElement,
  { ctrlKey, metaKey, shiftKey, altKey }: MouseEvent,
): boolean {
  return own.closest('a') !== null && (ctrlKey || metaKey || shiftKey || altKey);
}
