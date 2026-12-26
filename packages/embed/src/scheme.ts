/** Whether a page is dark by its `color-scheme`. A page that can be both follows the visitor's computer. */
export function isDarkScheme(colorScheme: string, prefersDark: boolean): boolean {
  const schemes = colorScheme.split(' ');
  return schemes.includes('dark') && (prefersDark || !schemes.includes('light'));
}
