// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { parseInline, parseMarkdown } from './markdown.ts';

const HTML_MSG = "Raw HTML isn't allowed. Use **bold** or *italic*.";
const H1_MSG = 'Use ## or ### for headings. The step title is the top heading.';
const IMG_MSG = "Images aren't allowed. Use a figure.";
const LINK_MSG = 'Links must start with https://.';
const UNCLOSED_CARD = "This card isn't closed. End it with a ::: line.";
const NESTED_CARD = "Cards can't be nested.";
const INLINE_ONLY = 'Only inline markup is allowed here.';

describe('parseMarkdown blocks', () => {
  it('parses bold and code inside a paragraph', () => {
    const { blocks, errors } = parseMarkdown('A **bold** and `code` line');
    expect(errors).toEqual([]);
    expect(blocks).toEqual([
      {
        t: 'p',
        c: [
          { t: 'text', v: 'A ' },
          { t: 'strong', c: [{ t: 'text', v: 'bold' }] },
          { t: 'text', v: ' and ' },
          { t: 'code', v: 'code' },
          { t: 'text', v: ' line' },
        ],
      },
    ]);
  });

  it('parses a card with a title, a paragraph, and a figure', () => {
    const { blocks, errors } = parseMarkdown(
      ':::card Chaining\nEach bucket holds a list.\n[[figure:chain]]\n:::',
    );
    expect(errors).toEqual([]);
    expect(blocks).toEqual([
      {
        t: 'card',
        tone: 'card',
        title: 'Chaining',
        blocks: [
          { t: 'p', c: [{ t: 'text', v: 'Each bucket holds a list.' }] },
          { t: 'figure', key: 'chain' },
        ],
      },
    ]);
  });

  it('parses two cards in a row', () => {
    const { blocks, errors } = parseMarkdown(':::card A\none\n:::\n:::card B\ntwo\n:::');
    expect(errors).toEqual([]);
    expect(blocks.map((b) => b.t)).toEqual(['card', 'card']);
  });

  it('parses an analogy with a null title', () => {
    const { blocks, errors } = parseMarkdown(':::analogy\nLike a coat check.\n:::');
    expect(errors).toEqual([]);
    expect(blocks).toEqual([
      {
        t: 'card',
        tone: 'analogy',
        title: null,
        blocks: [{ t: 'p', c: [{ t: 'text', v: 'Like a coat check.' }] }],
      },
    ]);
  });

  it('parses a card without a title and keeps blank lines inside the card', () => {
    const { blocks, errors } = parseMarkdown(':::card\none\n\ntwo\n:::');
    expect(errors).toEqual([]);
    expect(blocks).toMatchObject([
      { t: 'card', title: null, blocks: [{ t: 'p' }, { t: 'p' }] },
    ]);
  });

  it('parses figure lines with and without a key', () => {
    const { blocks, errors } = parseMarkdown('[[figure]]\n\n  [[figure:b-2]]  ');
    expect(errors).toEqual([]);
    expect(blocks).toEqual([
      { t: 'figure', key: null },
      { t: 'figure', key: 'b-2' },
    ]);
  });

  it('parses ## and ### headings', () => {
    const { blocks, errors } = parseMarkdown('## Big\n### Small *bit*');
    expect(errors).toEqual([]);
    expect(blocks).toEqual([
      { t: 'h', level: 2, c: [{ t: 'text', v: 'Big' }] },
      {
        t: 'h',
        level: 3,
        c: [
          { t: 'text', v: 'Small ' },
          { t: 'em', c: [{ t: 'text', v: 'bit' }] },
        ],
      },
    ]);
  });

  it('parses bullet and numbered lists, and a paragraph right after a list', () => {
    const { blocks, errors } = parseMarkdown('- one\n- two **b**\n1. first\n2. second\nafter');
    expect(errors).toEqual([]);
    expect(blocks).toMatchObject([
      { t: 'list', ordered: false, items: [[{ t: 'text', v: 'one' }], [{ t: 'text' }, { t: 'strong' }]] },
      { t: 'list', ordered: true, items: [[{ t: 'text', v: 'first' }], [{ t: 'text', v: 'second' }]] },
      { t: 'p', c: [{ t: 'text', v: 'after' }] },
    ]);
  });

  it('keeps a blank line between items in one list and joins indented continuation lines', () => {
    const { blocks, errors } = parseMarkdown('- one\n  more\n\n- two');
    expect(errors).toEqual([]);
    expect(blocks).toEqual([
      {
        t: 'list',
        ordered: false,
        items: [[{ t: 'text', v: 'one more' }], [{ t: 'text', v: 'two' }]],
      },
    ]);
  });

  it('splits paragraphs on blank lines and joins wrapped lines with a space', () => {
    const { blocks } = parseMarkdown('first\nline\n\nsecond');
    expect(blocks).toEqual([
      { t: 'p', c: [{ t: 'text', v: 'first line' }] },
      { t: 'p', c: [{ t: 'text', v: 'second' }] },
    ]);
  });

  it('returns nothing for blank input', () => {
    expect(parseMarkdown('  \n\n')).toEqual({ blocks: [], errors: [] });
  });

  it('handles CRLF line endings', () => {
    const { blocks, errors } = parseMarkdown('## Hi\r\n\r\ntext');
    expect(errors).toEqual([]);
    expect(blocks).toHaveLength(2);
  });
});

describe('parseMarkdown errors', () => {
  it('rejects raw HTML once, at its position', () => {
    const { errors } = parseMarkdown('<b>hi</b>');
    expect(errors).toEqual([{ line: 1, column: 1, message: HTML_MSG }]);
  });

  it('rejects a level 1 heading', () => {
    const { errors } = parseMarkdown('# Title');
    expect(errors).toEqual([{ line: 1, column: 1, message: H1_MSG }]);
  });

  it('rejects headings deeper than ###', () => {
    const { errors } = parseMarkdown('#### Deep');
    expect(errors).toEqual([{ line: 1, column: 1, message: 'Use ## or ### for headings.' }]);
  });

  it('rejects images', () => {
    const { errors } = parseMarkdown('![x](https://a.png)');
    expect(errors).toEqual([{ line: 1, column: 1, message: IMG_MSG }]);
  });

  it('rejects non-https links', () => {
    const { errors } = parseMarkdown('[x](http://a.com)');
    expect(errors).toEqual([{ line: 1, column: 1, message: LINK_MSG }]);
  });

  it('rejects a non-https link inside bold and still closes the bold', () => {
    const { blocks, errors } = parseMarkdown('**see [x](javascript:alert(1))** ok');
    expect(errors).toEqual([{ line: 1, column: 7, message: LINK_MSG }]);
    expect(blocks[0]).toMatchObject({ t: 'p', c: [{ t: 'strong' }, { t: 'text', v: ' ok' }] });
  });

  it('reports an unclosed card at its own line', () => {
    const { errors } = parseMarkdown('intro\n\n:::card Oops\nbody');
    expect(errors).toEqual([{ line: 3, column: 1, message: UNCLOSED_CARD }]);
  });

  it('reports a card inside a card once, well formed', () => {
    const { errors } = parseMarkdown(':::card A\n:::card B\nx\n:::\n:::');
    expect(errors).toEqual([{ line: 2, column: 1, message: NESTED_CARD }]);
  });

  it('reports a card inside a card once, with a single close', () => {
    const { errors } = parseMarkdown(':::card A\n:::card B\nx\n:::');
    expect(errors).toEqual([{ line: 2, column: 1, message: NESTED_CARD }]);
  });

  it('reports a ::: with no open card', () => {
    const { errors } = parseMarkdown('text\n:::');
    expect(errors).toEqual([{ line: 2, column: 1, message: "This ::: has no card to close." }]);
  });

  it('reports unknown containers and analogy titles', () => {
    expect(parseMarkdown(':::note\nx\n:::').errors).toEqual([
      { line: 1, column: 1, message: 'Unknown container. Use :::card or :::analogy.' },
    ]);
    expect(parseMarkdown(':::analogy Title\nx\n:::').errors).toEqual([
      { line: 1, column: 1, message: ":::analogy doesn't take a title." },
    ]);
  });

  it('reports a figure with trailing text or a bad key, and a figure in the middle of a line', () => {
    const msg = 'A figure goes on its own line as [[figure]] or [[figure:key]].';
    expect(parseMarkdown('[[figure]] caption').errors).toEqual([{ line: 1, column: 1, message: msg }]);
    expect(parseMarkdown('[[figure:Bad Key]]').errors).toEqual([{ line: 1, column: 1, message: msg }]);
    expect(parseMarkdown('see [[figure]] here').errors).toEqual([{ line: 1, column: 5, message: msg }]);
  });

  it('keeps plain double brackets as text', () => {
    const { blocks, errors } = parseMarkdown('grid is [[1, 2], [3, 4]]');
    expect(errors).toEqual([]);
    expect(blocks).toEqual([{ t: 'p', c: [{ t: 'text', v: 'grid is [[1, 2], [3, 4]]' }] }]);
  });

  it('rejects fenced code blocks once', () => {
    const { errors } = parseMarkdown('```js\nlet a = 1;\n# not a heading\n```\n\nafter');
    expect(errors).toEqual([
      { line: 1, column: 1, message: "Code blocks aren't allowed. Use inline code." },
    ]);
  });

  it('rejects * and + bullets and nested lists', () => {
    expect(parseMarkdown('* a').errors).toEqual([{ line: 1, column: 1, message: 'Use - for bullet lists.' }]);
    expect(parseMarkdown('- a\n  - b').errors).toEqual([
      { line: 2, column: 3, message: "Lists can't be nested." },
    ]);
  });

  it('places errors on the right line and column in later lines and cards', () => {
    const { errors } = parseMarkdown('ok\n\n:::card T\n  text <i>x</i>\n:::');
    expect(errors).toEqual([{ line: 4, column: 8, message: HTML_MSG }]);
  });

  it('flags non-text card titles', () => {
    expect(parseMarkdown(':::card **Bold**\nx\n:::').errors).toEqual([
      { line: 1, column: 1, message: 'Card titles are plain text.' },
    ]);
  });
});

describe('parseInline', () => {
  it('parses inline markup', () => {
    const { inline, errors } = parseInline('Use *this* and [docs](https://a.dev/x?y=(1)).');
    expect(errors).toEqual([]);
    expect(inline).toEqual([
      { t: 'text', v: 'Use ' },
      { t: 'em', c: [{ t: 'text', v: 'this' }] },
      { t: 'text', v: ' and ' },
      { t: 'link', href: 'https://a.dev/x?y=(1)', c: [{ t: 'text', v: 'docs' }] },
      { t: 'text', v: '.' },
    ]);
  });

  it('rejects block syntax', () => {
    expect(parseInline('- item').errors).toEqual([{ line: 1, column: 1, message: INLINE_ONLY }]);
    expect(parseInline('## head').errors).toEqual([{ line: 1, column: 1, message: INLINE_ONLY }]);
    expect(parseInline('1. one').errors).toEqual([{ line: 1, column: 1, message: INLINE_ONLY }]);
    expect(parseInline(':::card').errors).toEqual([{ line: 1, column: 1, message: INLINE_ONLY }]);
    expect(parseInline('[[figure]]').errors).toEqual([{ line: 1, column: 1, message: INLINE_ONLY }]);
  });

  it('reports an unclosed **', () => {
    const { errors } = parseInline('**open');
    expect(errors).toEqual([{ line: 1, column: 1, message: "This ** isn't closed." }]);
  });

  it('reports an unclosed * and an unclosed backtick', () => {
    expect(parseInline('a *open').errors).toEqual([{ line: 1, column: 3, message: "This * isn't closed." }]);
    expect(parseInline('a `open').errors).toEqual([{ line: 1, column: 3, message: "This ` isn't closed." }]);
  });

  it('nests emphasis', () => {
    const { inline, errors } = parseInline('***both*** and **bold *em* more**');
    expect(errors).toEqual([]);
    expect(inline).toEqual([
      { t: 'strong', c: [{ t: 'em', c: [{ t: 'text', v: 'both' }] }] },
      { t: 'text', v: ' and ' },
      {
        t: 'strong',
        c: [
          { t: 'text', v: 'bold ' },
          { t: 'em', c: [{ t: 'text', v: 'em' }] },
          { t: 'text', v: ' more' },
        ],
      },
    ]);
  });

  it('does not format inside code and keeps lone stars and angle brackets as text', () => {
    const { inline, errors } = parseInline('`a **b**` then 2 * 3 and a < b');
    expect(errors).toEqual([]);
    expect(inline).toEqual([
      { t: 'code', v: 'a **b**' },
      { t: 'text', v: ' then 2 * 3 and a < b' },
    ]);
  });

  it('keeps underscores as text', () => {
    expect(parseInline('snake_case_name').inline).toEqual([{ t: 'text', v: 'snake_case_name' }]);
  });

  it('rejects links with spaces, empty text, and unclosed links', () => {
    expect(parseInline('[x](https://a.com "t")').errors).toEqual([
      { line: 1, column: 1, message: "Link addresses can't contain spaces." },
    ]);
    expect(parseInline('[](https://a.com)').errors).toEqual([
      { line: 1, column: 1, message: 'Links need text.' },
    ]);
    expect(parseInline('see [x](https://a.com').errors).toEqual([
      { line: 1, column: 5, message: "This link isn't closed." },
    ]);
  });

  it('treats brackets without a link target as text', () => {
    expect(parseInline('array[0] and [note]')).toEqual({
      inline: [{ t: 'text', v: 'array[0] and [note]' }],
      errors: [],
    });
  });

  it('rejects autolinks', () => {
    expect(parseInline('see <https://a.com>').errors).toEqual([
      { line: 1, column: 5, message: 'Write links as [text](https://...).' },
    ]);
  });

  it('rejects a non-https link inside bold at the link position', () => {
    const { errors } = parseInline('**[x](http://a.com)**');
    expect(errors).toEqual([{ line: 1, column: 3, message: LINK_MSG }]);
  });

  it('maps columns across wrapped lines', () => {
    const { errors } = parseInline('fine line\n  then <b>x</b>');
    expect(errors).toEqual([{ line: 2, column: 8, message: HTML_MSG }]);
  });

  it('returns nothing for empty input', () => {
    expect(parseInline('')).toEqual({ inline: [], errors: [] });
  });
});

const FIGURE_MSG = 'A figure goes on its own line as [[figure]] or [[figure:key]].';
const DEEP_MSG = 'Markup is nested too deeply.';

function timed<T>(fn: () => T): { value: T; ms: number } {
  const start = performance.now();
  const value = fn();
  return { value, ms: performance.now() - start };
}

describe('hostile input', () => {
  it('reports deep emphasis nesting once instead of overflowing the stack', () => {
    const { value, ms } = timed(() => parseMarkdown('*a '.repeat(3000)));
    expect(ms).toBeLessThan(2000);
    expect(value.errors).toEqual([{ line: 1, column: 97, message: DEEP_MSG }]);
    const mixed = timed(() => parseMarkdown('**a *b '.repeat(3000)));
    expect(mixed.ms).toBeLessThan(2000);
    expect(mixed.value.errors).toEqual([{ line: 1, column: 113, message: DEEP_MSG }]);
  });

  it('does the same for parseInline', () => {
    const { value, ms } = timed(() => parseInline('*a '.repeat(3000)));
    expect(ms).toBeLessThan(2000);
    expect(value.errors).toEqual([{ line: 1, column: 97, message: DEEP_MSG }]);
  });

  it('parses many unclosed links in linear time', () => {
    const { value, ms } = timed(() => parseMarkdown('[a](b '.repeat(50000)));
    expect(ms).toBeLessThan(2000);
    expect(value.errors.length).toBeGreaterThan(0);
    expect(value.errors[0]).toEqual({ line: 1, column: 1, message: "This link isn't closed." });
  });

  it('parses many unclosed links across many lines in near-linear time', () => {
    const { value, ms } = timed(() => parseMarkdown('[a](b\n'.repeat(20000)));
    expect(ms).toBeLessThan(2000);
    expect(value.errors.length).toBeGreaterThan(0);
  });

  it('parses many unclosed images and figure openers in linear time', () => {
    for (const unit of ['![a](b ', '[[figure ', '_a ', '~~a ', '[a][b ']) {
      const { ms } = timed(() => parseMarkdown(unit.repeat(30000)));
      expect(ms).toBeLessThan(2000);
    }
  });

  it('caps links nested inside link labels', () => {
    let s = 'a';
    for (let i = 0; i < 2000; i++) s = `[${s}](https://x.dev)`;
    const { value, ms } = timed(() => parseMarkdown(s));
    expect(ms).toBeLessThan(2000);
    expect(value.errors.filter((e) => e.message === DEEP_MSG)).toHaveLength(1);
  });

  it('checks heading closers in linear time and keeps their position', () => {
    for (const tail of ['x', '#x', '\tx']) {
      for (const gap of [' ', '\t']) {
        const { value, ms } = timed(() => parseMarkdown(`## a${gap.repeat(50000)}${tail}`));
        expect(ms).toBeLessThan(2000);
        expect(value.errors).toEqual([]);
      }
    }
    const hashes = timed(() => parseMarkdown(`## a ${'#'.repeat(50000)}x`));
    expect(hashes.ms).toBeLessThan(2000);
    expect(hashes.value.errors).toEqual([]);
    expect(parseMarkdown('## Title ##').errors).toEqual([
      { line: 1, column: 10, message: "Don't close a heading with #." },
    ]);
    expect(parseMarkdown(`## a${' '.repeat(50000)}##`).errors).toEqual([
      { line: 1, column: 50005, message: "Don't close a heading with #." },
    ]);
  });

  it('keeps normal nesting below the cap error-free', () => {
    const { errors } = parseInline(`${'**a *b '.repeat(8)}c${'* a**'.repeat(8)}`);
    expect(errors.filter((e) => e.message === DEEP_MSG)).toEqual([]);
  });
});

describe('markdown outside the subset', () => {
  const err = (src: string) => parseMarkdown(src).errors;

  it('rejects tables, once per table', () => {
    const msg = "Tables aren't allowed. Use a figure.";
    expect(err('| a | b |\n|---|---|\n| 1 | 2 |')).toEqual([{ line: 1, column: 1, message: msg }]);
    expect(err('text\n\n  |---|---|')).toEqual([{ line: 3, column: 3, message: msg }]);
    expect(err('a | b\n--|--\n1 | 2')).toEqual([{ line: 2, column: 1, message: msg }]);
    expect(err('a\n\n|x| is the size')).toEqual([{ line: 3, column: 1, message: msg }]);
  });

  it('allows a lone pipe in text', () => {
    expect(err('a | b and x || y')).toEqual([]);
    expect(err('use `|` here')).toEqual([]);
  });

  it('rejects block quotes, once per quote', () => {
    const msg = "Block quotes aren't allowed. Use a card.";
    expect(err('> quoted\n> more')).toEqual([{ line: 1, column: 1, message: msg }]);
    expect(err('text\n\n  > q')).toEqual([{ line: 3, column: 3, message: msg }]);
    expect(err('> a\n\n> b')).toEqual([
      { line: 1, column: 1, message: msg },
      { line: 3, column: 1, message: msg },
    ]);
  });

  it('rejects horizontal rules', () => {
    const msg = "Horizontal rules aren't allowed. Start a new heading or card instead.";
    for (const rule of ['---', '***', '___', '- - -', '----']) {
      expect(err(rule)).toEqual([{ line: 1, column: 1, message: msg }]);
    }
    expect(err('a\n\n  ---')).toEqual([{ line: 3, column: 3, message: msg }]);
  });

  it('does not mistake emphasis or dashes for rules', () => {
    expect(err('***both***')).toEqual([]);
    expect(err('-- x')).toEqual([]);
    expect(err('x --- y')).toEqual([]);
  });

  it('rejects strikethrough', () => {
    const msg = "Strikethrough isn't allowed. Reword the text instead.";
    expect(err('a ~~gone~~ b')).toEqual([{ line: 1, column: 3, message: msg }]);
    expect(err('a ~~ b ~~ c')).toEqual([]);
    expect(err('about ~5 or ~10')).toEqual([]);
    expect(err('`~~x~~`')).toEqual([]);
  });

  it('rejects underscore emphasis but keeps underscores in words and code', () => {
    const msg = 'Use *italic* and **bold**, not underscores.';
    expect(err('an _em_ here')).toEqual([{ line: 1, column: 4, message: msg }]);
    expect(err('a __strong__ b')).toEqual([{ line: 1, column: 3, message: msg }]);
    expect(err('(_em_)')).toEqual([{ line: 1, column: 2, message: msg }]);
    expect(err('- list _em_ item')).toEqual([{ line: 1, column: 8, message: msg }]);
    for (const ok of [
      'snake_case_name and other_var',
      '_private is a convention',
      '_a_b stays',
      'call `__init__` and `_x_`',
      'a_ b',
      'x * _ * y',
      'path my_dir/some_file_name.py',
    ]) {
      expect(err(ok)).toEqual([]);
    }
  });

  it('rejects reference links and definitions', () => {
    const link = "Reference links aren't allowed. Write links as [text](https://...).";
    const def = "Link definitions aren't allowed. Write links as [text](https://...).";
    expect(err('see [a][1] now')).toEqual([{ line: 1, column: 5, message: link }]);
    expect(err('[a][]')).toEqual([{ line: 1, column: 1, message: link }]);
    expect(err('[1]: https://a.dev')).toEqual([{ line: 1, column: 1, message: def }]);
    expect(err('x\n\n  [note]: https://a.dev/x')).toEqual([{ line: 3, column: 3, message: def }]);
  });

  it('keeps index expressions as text', () => {
    expect(err('matrix[i][j] = grid[0][1]')).toEqual([]);
    expect(err('array[0] and [note]')).toEqual([]);
    expect(err('grid is [[1, 2], [3, 4]]')).toEqual([]);
  });

  it('rejects task lists', () => {
    const msg = "Task lists aren't allowed. Use a plain - list.";
    expect(err('- [ ] todo')).toEqual([{ line: 1, column: 3, message: msg }]);
    expect(err('- [x] done')).toEqual([{ line: 1, column: 3, message: msg }]);
    expect(err('1. [ ] a')).toEqual([{ line: 1, column: 4, message: msg }]);
    expect(err('- [link](https://a.dev)\n- [note] fine')).toEqual([]);
  });

  it('rejects indented code', () => {
    const msg = "Indented code isn't allowed. Use inline code.";
    expect(err('text\n\n    code here\n    more')).toEqual([{ line: 3, column: 5, message: msg }]);
    expect(err('\tcode')).toEqual([{ line: 1, column: 2, message: msg }]);
    expect(err('a\n\n    x\n\nb\n\n    y')).toEqual([
      { line: 3, column: 5, message: msg },
      { line: 7, column: 5, message: msg },
    ]);
  });

  it('allows deep indent in a list item, a card, or a wrapped paragraph', () => {
    expect(err('- a\n    wrapped')).toEqual([]);
    expect(err('- a\n\n    para')).toEqual([]);
    expect(err(':::card\n    x\n:::')).toEqual([]);
    expect(err('a\n    wrapped')).toEqual([]);
  });

  it('rejects a heading with a trailing ##', () => {
    const msg = "Don't close a heading with #.";
    expect(err('## Title ##')).toEqual([{ line: 1, column: 10, message: msg }]);
    expect(err('### Title ###')).toEqual([{ line: 1, column: 11, message: msg }]);
    expect(err('## C#')).toEqual([]);
    expect(err('## Title')).toEqual([]);
  });

  it('rejects mistyped figure lines in any case or spacing', () => {
    for (const bad of ['[[Figure]]', '[[ figure ]]', '[[figure: key]]', '[[FIGURE:key]]']) {
      expect(err(bad)).toEqual([{ line: 1, column: 1, message: FIGURE_MSG }]);
    }
    expect(err('see [[Figure]] here')).toEqual([{ line: 1, column: 5, message: FIGURE_MSG }]);
    expect(parseInline('[[Figure]]').errors).toEqual([{ line: 1, column: 1, message: INLINE_ONLY }]);
  });

  it('applies the inline rules in parseInline too', () => {
    expect(parseInline('an _em_ and ~~old~~').errors.map((e) => e.column)).toEqual([4, 13]);
    expect(parseInline('see [a][1]').errors).toEqual([
      {
        line: 1,
        column: 5,
        message: "Reference links aren't allowed. Write links as [text](https://...).",
      },
    ]);
  });
});

describe('error positions and containers', () => {
  it('reports a fence line in parseInline once', () => {
    expect(parseInline('```js').errors).toEqual([{ line: 1, column: 1, message: INLINE_ONLY }]);
    expect(parseInline('~~~').errors).toEqual([{ line: 1, column: 1, message: INLINE_ONLY }]);
  });

  it('keeps an unknown container from swallowing the next real close', () => {
    const { blocks, errors } = parseMarkdown(':::note\nx\n:::card A\nb\n:::');
    expect(errors).toEqual([
      { line: 1, column: 1, message: 'Unknown container. Use :::card or :::analogy.' },
    ]);
    expect(blocks.map((b) => b.t)).toEqual(['p', 'card']);
  });

  it('still closes an unknown container with its own :::', () => {
    expect(parseMarkdown(':::note\nx\n:::').errors).toEqual([
      { line: 1, column: 1, message: 'Unknown container. Use :::card or :::analogy.' },
    ]);
    expect(parseMarkdown(':::note\nx\n:::\n:::').errors).toEqual([
      { line: 1, column: 1, message: 'Unknown container. Use :::card or :::analogy.' },
      { line: 4, column: 1, message: 'This ::: has no card to close.' },
    ]);
  });

  it('maps columns inside a list item, a heading, and a card title', () => {
    expect(parseMarkdown('- one <b>x</b>').errors).toEqual([{ line: 1, column: 7, message: HTML_MSG }]);
    expect(parseMarkdown('1. one <b>x</b>').errors).toEqual([{ line: 1, column: 8, message: HTML_MSG }]);
    expect(parseMarkdown('## Hi <b>x</b>').errors).toEqual([{ line: 1, column: 7, message: HTML_MSG }]);
    expect(parseMarkdown('  ### Hi <b>x</b>').errors).toEqual([{ line: 1, column: 10, message: HTML_MSG }]);
    expect(parseMarkdown(':::card A <b>x</b>\nx\n:::').errors).toEqual([
      { line: 1, column: 11, message: HTML_MSG },
    ]);
    expect(parseMarkdown('x\n\n- a\n- b `open').errors).toEqual([
      { line: 4, column: 5, message: "This ` isn't closed." },
    ]);
  });

  it('counts columns in UTF-16 code units, so an emoji is 2', () => {
    expect(parseMarkdown('\u{1F642} <b>x</b>').errors).toEqual([{ line: 1, column: 4, message: HTML_MSG }]);
  });
});
