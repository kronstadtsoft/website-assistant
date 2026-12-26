import type { Look, SiteState } from '@website-assistant/core';
import { type ReactNode, useState } from 'react';
import { words } from '../messages/messages.ts';
import { settingsFrom } from '../settings/settings-form.ts';
import { SettingsFrame } from '../settings/settings-frame.tsx';
import { useSettingsForm } from '../settings/use-settings-form.ts';
import { ButtonPart } from './button-part.tsx';
import { ColorsPart } from './colors-part.tsx';
import { CssPart } from './css-part.tsx';
import { LookPreview, type Shown } from './look-preview.tsx';
import { StartPart } from './start-part.tsx';
import { TextPart } from './text-part.tsx';
import { WindowPart } from './window-part.tsx';

/** The fields, and beside them what they make. */
export function LookEditor({ site, others }: { site: SiteState; others: SiteState[] }): ReactNode {
  const editor = useSettingsForm(site);
  const { form, change } = editor;
  const [shown, setShown] = useState<Shown>('chat');
  const { look } = form;
  function changeLook(next: Partial<Look>): void {
    change({ look: { ...look, ...next } });
  }
  return (
    <SettingsFrame title={words.look.title} editor={editor}>
      <div className="look">
        {/* Whoever changes the button wants to see the button. */}
        <div>
          <div onFocus={() => setShown('chat')}>
            <StartPart site={site.id} others={others} look={look} onChange={changeLook} />
            <ColorsPart key={editor.undone} look={look} onChange={changeLook} />
            <TextPart look={look} onChange={changeLook} />
            <WindowPart look={look} onChange={changeLook} />
          </div>
          <div onFocus={() => setShown('button')}>
            <ButtonPart look={look} onChange={changeLook} />
          </div>
          <CssPart look={look} onChange={changeLook} />
        </div>
        <LookPreview settings={settingsFrom(form)} shown={shown} onShow={setShown} />
      </div>
    </SettingsFrame>
  );
}
