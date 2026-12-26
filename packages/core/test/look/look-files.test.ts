import { describe, expect, it } from 'vitest';
import { isVariable } from '../../src/look/font-tables.ts';
import { Look } from '../../src/look/look.ts';
import { fileFrom, kindOf } from '../../src/look/look-files.ts';
import { PackedLook } from '../../src/look/packed-look.ts';
import { parse } from '../../src/shared/valid.ts';
import { sampleSettings } from '../../testing/index.ts';
import { FVAR, sampleFont, samplePicture } from '../../testing/look-files.ts';
import { SITE } from '../../testing/shop/shop.ts';
import { visit } from '../../testing/shop/visitor.ts';

const DAY = 24 * 60 * 60 * 1000;
const PICTURE = samplePicture();
const FONT = sampleFont();

describe(kindOf, () => {
  it.each([
    ['a picture', PICTURE, 'image/png'],
    ['a font', FONT, 'font/woff2'],
    ['a picture that is too wide', samplePicture({ side: 513 }), null],
    ['a picture without a size', samplePicture({ side: 0 }).subarray(0, 20), null],
    ['a picture that is too heavy', samplePicture({ more: 'a'.repeat(100_000) }), null],
    ['a page', new TextEncoder().encode('<svg onload="alert(1)">'), null],
    ['nothing', new Uint8Array(), null],
  ])('knows %s', (_name, data, kind) => {
    expect(kindOf(data)).toBe(kind);
  });
});

describe(isVariable, () => {
  it.each([
    [
      'its table is there',
      [
        [0, 5],
        [FVAR, 9],
      ],
      true,
    ],
    [
      'it is not',
      [
        [0, 5],
        [1, 9],
      ],
      false,
    ],
    [
      'a length has several bytes',
      [
        [0, 129, 130, 5],
        [FVAR, 9],
      ],
      true,
    ],
    [
      'the shapes are packed, so they have two lengths',
      [
        [10, 5, FVAR],
        [11, 5, 0],
        [0, 5],
      ],
      false,
    ],
    [
      'the shapes are as they were',
      [
        [10 + 192, 5],
        [FVAR, 9],
      ],
      true,
    ],
    [
      'another table is packed',
      [
        [64, 5, FVAR],
        [0, 1],
      ],
      false,
    ],
    [
      'a table has a name of its own',
      [
        [63, 97, 98, 99, FVAR, 5],
        [0, 1],
      ],
      false,
    ],
  ])('says so when %s', (_name, tables, is) => {
    expect(isVariable(sampleFont(tables))).toBe(is);
  });

  it('reads no further than the file goes', () => {
    expect(
      isVariable(
        sampleFont([
          [0, 5],
          [1, 5],
        ]).subarray(0, 50),
      ),
    ).toBe(false);
    expect(isVariable(FONT.subarray(0, 10))).toBe(false);
  });
});

describe('the files of the looks', () => {
  it('are kept, and used by a site only when they are there', async () => {
    const { chat, shop } = await visit();
    const { looks, sites } = shop.staff;
    const { id, isVariable: hasWeights } = await looks.add(sampleFont([[FVAR, 9]]));
    expect(hasWeights).toBe(true);
    const { id: logo } = await looks.add(PICTURE);
    const ownFont = { name: 'Lin', regular: id, isVariable: true };
    const look = parse(Look, { logo, ownFont });
    await sites.save(SITE, 0, sampleSettings({ look }));
    expect(await chat.file(logo)).toStrictEqual({ id: logo, data: PICTURE });
    expect(await chat.file('../secret')).toBeNull();
    const missing = parse(Look, { logo: 'f'.repeat(64) });
    await expect(sites.save(SITE, 1, sampleSettings({ look: missing }))).rejects.toThrow(
      'not found',
    );
    await expect(looks.add(new Uint8Array([1, 2]))).rejects.toThrow('not valid: file');
  });

  it('go after a day when no saved look uses them', async () => {
    const { chat, shop } = await visit();
    const { looks, sites } = shop.staff;
    const { id: used } = await looks.add(PICTURE);
    const { id: tried } = await looks.add(samplePicture({ more: 'b' }));
    const look = parse(Look, { logo: used });
    await sites.save(SITE, 0, sampleSettings({ look }));
    await sites.save(SITE, 1, sampleSettings());
    shop.parts.clock.at += DAY + 1;
    await shop.office.chores.run('delete what is old');
    // An earlier version of the settings can be used again.
    expect(await chat.file(used)).not.toBeNull();
    expect(await chat.file(tried)).toBeNull();
  });
});

describe('a look as one file', () => {
  it('brings its files to another installation', async () => {
    const [here, there] = [await visit(), await visit()];
    const { id: logo } = await here.shop.staff.looks.add(PICTURE);
    const { id: regular } = await here.shop.staff.looks.add(FONT);
    const ownFont = { name: 'Lin', regular, isVariable: false };
    const look = parse(Look, { logo, ownFont, corners: 4 });
    const file = Response.json(await here.shop.staff.looks.pack(look));
    const packed: unknown = await file.json();
    expect(await there.chat.file(logo)).toBeNull();
    expect(await there.shop.staff.looks.unpack(parse(PackedLook, packed))).toStrictEqual(look);
    expect(await there.chat.file(logo)).toStrictEqual({ id: logo, data: PICTURE });
    expect(await there.chat.file(regular)).toStrictEqual({ id: regular, data: FONT });
  });

  it('can be written by hand', () => {
    const written = { websiteAssistantLook: 1, look: { corners: 0 } };
    expect(parse(PackedLook, written)).toMatchObject({ look: { corners: 0 }, files: {} });
  });

  it('is refused when a file is missing, or is not what the look says', async () => {
    const { shop } = await visit();
    const [picture, font] = [await fileFrom(PICTURE), await fileFrom(FONT)];
    const look = parse(Look, { logo: picture.id });
    const { looks } = shop.staff;
    const packed = { websiteAssistantLook: 1 as const, look };
    await expect(looks.unpack({ ...packed, files: {} })).rejects.toThrow('not valid: files');
    const other = { [picture.id]: font.data.toBase64() };
    await expect(looks.unpack({ ...packed, files: other })).rejects.toThrow('not valid: files');
    const wrongPlace = parse(Look, { logo: font.id });
    const files = { [font.id]: font.data.toBase64() };
    await expect(looks.unpack({ ...packed, look: wrongPlace, files })).rejects.toThrow('not valid');
  });
});
