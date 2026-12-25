import { describe, expect, it } from 'vitest';
import { graderFrom } from '../scripts/program.ts';

describe('a grader that is a program', () => {
  it('reads the prompt and prints the reply', async () => {
    expect(await graderFrom('tr a-z A-Z')('ceva')).toBe('CEVA');
  });

  it('fails when the program does', async () => {
    await expect(graderFrom('cat > /dev/null; exit 3')('x')).rejects.toThrow('stopped with 3');
  });
});
