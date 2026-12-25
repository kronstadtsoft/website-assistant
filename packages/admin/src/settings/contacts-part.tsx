import { MAX_SETTINGS } from '@website-assistant/core/values';
import type { ReactNode } from 'react';
import { words } from '../messages/messages.ts';
import { Button } from '../parts/button.tsx';
import { Field } from '../parts/field.tsx';
import { tooLong } from '../parts/too-long.ts';
import type { PartProps } from './part.ts';
import { type ContactForm, isWrongContact, isWrongPage, oneMore } from './settings-form.ts';

/** Where visitors can ask a person, and what they can read about their data. */
export function ContactsPart({ form, onChange }: PartProps): ReactNode {
  const { contacts, privacyUrl } = form;
  function changeOne(change: Pick<ContactForm, 'id'> & Partial<ContactForm>): void {
    onChange({
      contacts: contacts.map((one) => (one.id === change.id ? { ...one, ...change } : one)),
    });
  }
  return (
    <section className="part">
      <h2>{words.settings.fields.contacts}</h2>
      <p className="soft">{words.settings.contactsHelp}</p>
      {contacts.map((contact, index) => (
        <fieldset key={contact.id} className="contact">
          <legend className="hidden">{words.settings.contact(index + 1)}</legend>
          <Field
            label={words.settings.contactLabel}
            value={contact.label}
            wrong={tooLong(contact.label, MAX_SETTINGS.contactLabel)}
            onChange={(label) => changeOne({ id: contact.id, label })}
          />
          <Field
            label={words.settings.contactWhere}
            value={contact.where}
            wrong={
              isWrongContact(contact.where)
                ? words.settings.badContact
                : tooLong(contact.where, MAX_SETTINGS.link)
            }
            onChange={(where) => changeOne({ id: contact.id, where })}
          />
          <Button
            kind="quiet"
            about={contact.label || words.settings.contact(index + 1)}
            onPress={() => onChange({ contacts: contacts.filter(({ id }) => id !== contact.id) })}
          >
            {words.settings.removeContact}
          </Button>
        </fieldset>
      ))}
      {contacts.length < MAX_SETTINGS.contacts && (
        <div>
          <Button onPress={() => onChange({ contacts: oneMore(contacts) })}>
            {words.settings.addContact}
          </Button>
        </div>
      )}
      <Field
        label={words.settings.fields.privacyUrl}
        value={privacyUrl}
        wrong={
          isWrongPage(privacyUrl) ? words.texts.badLink : tooLong(privacyUrl, MAX_SETTINGS.link)
        }
        onChange={(next) => onChange({ privacyUrl: next })}
        optional
      />
    </section>
  );
}
