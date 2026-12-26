import type { SiteSettings } from '@website-assistant/core';
import { createPreviewFrame, type PreviewFrame } from '@website-assistant/embed/preview';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { words } from '../messages/messages.ts';
import { Switch } from '../parts/switch.tsx';
import { FILES } from './look-data.ts';
import { optionsOf } from './look-part.ts';

export type Shown = keyof typeof words.look.parts;

/** The real button and the real chat, with what is on the screen now and nobody has saved yet. */
export function LookPreview({
  settings,
  shown,
  onShow,
}: {
  settings: SiteSettings;
  shown: Shown;
  onShow: (shown: Shown) => void;
}): ReactNode {
  const [site, setSite] = useState<keyof typeof words.look.sites>('light');
  const [device, setDevice] = useState<keyof typeof words.look.devices>('computer');
  const place = useRef<HTMLDivElement>(null);
  const frame = useRef<PreviewFrame>(null);
  useEffect(() => {
    const made = createPreviewFrame(words.look.preview);
    frame.current = made;
    place.current?.append(made.element);
    return () => {
      made.stop();
      made.element.remove();
    };
  }, []);
  useEffect(() => {
    frame.current?.tell({
      settings,
      isDark: site === 'dark',
      isOpen: shown !== 'button',
      isNew: shown === 'start',
      files: FILES,
    });
  });
  return (
    <section className="preview" aria-label={words.look.preview}>
      <div className="row">
        <Switch
          label={words.look.shown}
          value={shown}
          options={optionsOf(words.look.parts)}
          onChange={onShow}
        />
        <Switch
          label={words.look.site}
          value={site}
          options={optionsOf(words.look.sites)}
          onChange={setSite}
        />
        <Switch
          label={words.look.device}
          value={device}
          options={optionsOf(words.look.devices)}
          onChange={setDevice}
        />
      </div>
      <div ref={place} className={`screen ${device}`} />
    </section>
  );
}
