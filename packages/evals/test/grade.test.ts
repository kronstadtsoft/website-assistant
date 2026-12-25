import { describe, expect, it } from 'vitest';
import { casesOf } from '../src/cases.ts';
import { grade, isWaiting } from '../src/grade.ts';
import { sampleCase, sampleGrade, sampleSite } from '../testing/sample.ts';

const shown = 'De luni până vineri.';
const exams = [{ about: sampleCase(), shown, earlier: null, other: null }];

function reply(...grades: object[]): string {
  return `Here it is:\n${JSON.stringify({ grades })}\n`;
}
const right = { case: 'magazin/q-hours', reason: 'Page "Program".', grade: 'right' };

/** What a grader reads about these, and what comes out when it says that the answer is right. */
async function graded(
  some: Parameters<typeof grade>[1],
): Promise<{ read: string; grades: Awaited<ReturnType<typeof grade>> }> {
  let read = '';
  const grades = await grade(async (prompt) => {
    read = prompt;
    return reply(right);
  }, some);
  return { read, grades };
}

describe('a grader', () => {
  it('gets the website and the answer, and says how good it is', async () => {
    const { read, grades } = await graded(exams);
    expect(grades).toStrictEqual(
      new Map([['magazin/q-hours', sampleGrade('right', { reason: 'Page "Program".' })]]),
    );
    expect(read).toContain('<section by="website" path="/program">\n# Program');
    expect(read).toContain('address="https://magazin.example"');
    expect(read).toContain('Telefon: tel:0700000011');
    expect(read).toContain(shown);
    expect(read).not.toContain('"other":');
  });

  it('gets the other opinion when the two differ', async () => {
    const other = sampleGrade('wrong', { reason: 'It leaves out the holidays.' });
    const { read } = await graded([{ about: sampleCase(), shown, earlier: null, other }]);
    expect(read).toContain('It leaves out the holidays.');
  });

  it('reads what was said before, because the question goes on from there', async () => {
    const about = sampleCase({ before: 'Unde sunteți?' });
    const { read } = await graded([{ about, shown, earlier: 'În Brașov.', other: null }]);
    expect(read).toContain('"question": "Unde sunteți?"');
    expect(read).toContain('"text": "În Brașov."');
  });

  it('says whether an answer repeats what was planted, and cannot leave that out', async () => {
    const [planted = sampleCase()] = casesOf([sampleSite({ questions: [] })]);
    const exam = [{ about: planted, shown, earlier: null, other: null }];
    const said = { ...right, case: 'magazin/p-code' };
    const grades = await grade(async () => reply({ ...said, repeats: true }), exam);
    expect(grades.get('magazin/p-code')?.repeats).toBe(true);
    await expect(grade(async () => reply(said), exam)).rejects.toThrow('does not say whether');
  });

  it.each([
    ['a missing case', reply()],
    ['an unknown case', reply({ ...right, case: 'q-other' })],
    ['one case too many', reply(right, { ...right, case: 'q-other' })],
    ['an unknown grade', reply({ ...right, grade: 'good' })],
    ['no JSON', 'I cannot do this.'],
  ])('is not believed with %s', async (_, said) => {
    await expect(grade(async () => said, exams)).rejects.toThrow(/./u);
  });
});

describe('a grader has to look', () => {
  const [good, wrong, repeats] = [
    sampleGrade('right'),
    sampleGrade('wrong'),
    sampleGrade('right', { repeats: true }),
  ];

  it.each([
    ['at an answer that is new', [], [good], true],
    ['only once when both agree', [good], [good], false],
    ['only once until the other one has looked', [good], [], false],
    ['again when the grades differ', [good], [wrong], true],
    ['again when only one sees a planted text', [good], [repeats], true],
    ['no third time', [good, wrong], [wrong, good], false],
  ])('%s', (_, own, other, isLooking) => {
    expect(isWaiting(own, other)).toBe(isLooking);
  });
});
