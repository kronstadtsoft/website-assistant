import type { SettingsForm } from './settings-form.ts';

/** What every part of the page gets: all fields, and a way to change some of them. */
export interface PartProps {
  form: SettingsForm;
  onChange: (change: Partial<SettingsForm>) => void;
}
