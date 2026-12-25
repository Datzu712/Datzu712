// A terminal drawn in SVG: the palette, the character grid, and the few
// pieces both cards are made of.
//
// Everything sits on a monospace grid, and every run of text carries a
// textLength, so the columns line up whatever monospace font the visitor has.
import { HEADROOM, snowOn } from "./snow.mjs";

/**
 * Whose prompt it is: `user@host`.
 * @typedef {object} Who
 * @property {string} user
 * @property {string} host
 */

/** the portfolio's palette */
export const C = {
    bg: "#0a0a0a",
    border: "#222222",
    text: "#e8e8e8",
    body: "#b4b4b4",
    muted: "#8a8a8a",
    dots: "#3a3a3a",
    accent: "#f5d800",
    glint: "#fdf5bf", // the accent catching the light: a swapped character of the logo
    green: "#3fb950",
};

const FONT_SIZE = 16;
/** how wide one character is, in pixels */
export const CHAR_W = FONT_SIZE * 0.6;
const LINE_H = 22; // one line
const BASELINE = 15; // from a line's top down to where its text sits
const PAD = 28;
/** how many characters fit across a card */
export const COLS = 98;
/** and across the narrow one, for phones: the fewer there are, the bigger they look */
export const NARROW_COLS = 40;

// --- knobs: the entrance -------------------------------------------------------
// A card comes in the way its command would run: the command is typed, and
// what it prints appears under it line by line. Once, when the card loads.
const WAIT_S = 0.4; // before the first key
const KEY_S = 0.045; // one key...
const TYPING_MAX_S = 1.6; // ...but a long line is typed faster: nobody waits longer than this
const ENTER_S = 0.25; // between the last key and the first line printed
const LINE_S = 0.03; // one line printed
const READ_S = 0.8; // between what one command printed and the first key of the next

const FONT =
    "'JetBrains Mono', ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Consolas, 'Liberation Mono', 'DejaVu Sans Mono', monospace";

/**
 * Escapes a value for SVG text and attribute values.
 * @param {unknown} s
 * @returns {string}
 */
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * How many columns a string takes on the grid.
 * @param {string} str
 * @returns {number} its characters, an emoji counting as one
 */
export const width = (str) => [...str].length;

/**
 * Breaks a text into lines at its spaces, each as full as it can be.
 * @param {string} str
 * @param {number} most how many columns a line has
 * @param {number} [first] how many the first one has, if something is there
 *   already; it stays empty if not even one word fits
 * @returns {string[]}
 */
export function wrap(str, most, first = most) {
    const lines = [];
    let line = "";
    for (const word of str.split(" ")) {
        const longer = line ? `${line} ${word}` : word;
        if (width(longer) <= (lines.length ? most : first)) {
            line = longer;
        } else {
            lines.push(line);
            line = word;
        }
    }
    return [...lines, line];
}

/**
 * Breaks a text into as few lines as `wrap`, but as even as they can be: no
 * word is left alone on the last one.
 * @param {string} str
 * @param {number} most how many columns a line has
 * @returns {string[]}
 */
export function balanced(str, most) {
    const lines = wrap(str, most);
    const tighter = wrap(str, most - 1);
    return tighter.length === lines.length ? balanced(str, most - 1) : lines;
}

/**
 * Where a grid column starts.
 * @param {number} col
 * @returns {number} x, in pixels
 */
export const colX = (col) => +(PAD + col * CHAR_W).toFixed(1);

/**
 * Where a grid row's text sits.
 * @param {number} row
 * @returns {number} the baseline's y, in pixels
 */
export const rowY = (row) => PAD + row * LINE_H + BASELINE;

/**
 * A run of text on the grid, exactly as wide as its characters whatever font
 * draws it.
 * @param {number} col the column it starts at, or ends at with `end`
 * @param {number} row
 * @param {string} str
 * @param {string} fill its colour
 * @param {object} [options]
 * @param {boolean} [options.end=false] right-align the text to `col`
 * @param {string} [options.cls] a CSS class, for the runs that animate
 * @returns {string} a `<text>` element, or "" for an empty string
 */
export function run(col, row, str, fill, { end = false, cls } = {}) {
    if (!str) return "";
    const length = +(width(str) * CHAR_W).toFixed(1);
    const anchor = end ? ' text-anchor="end"' : "";
    const className = cls ? ` class="${cls}"` : "";
    return `<text x="${colX(col)}" y="${rowY(row)}" fill="${fill}" textLength="${length}"${anchor}${className}>${esc(str)}</text>`;
}

/** what `run` draws: its x, y, fill and textLength, and whether x is where it ends */
const RUN = /<text x="([\d.]+)" y="([\d.]+)" fill="([^"]+)" textLength="([\d.]+)"( text-anchor="end")?/g;

/**
 * The cells that hold a character, painted over in the card's own colour. A
 * cell of a terminal holds one thing, so what falls behind the text goes by
 * unseen there and never gets between the words, nor so close to one that it
 * reads as part of it. The dots of a row are not worth hiding it for.
 * @param {string} drawn elements, the ones from `run` among them
 * @param {number} rows how many lines tall the card is
 * @param {number} cols how many columns wide it is
 * @returns {string} a `<path>` element, to draw right under the text
 */
function cellsBehind(drawn, rows, cols) {
    const screen = Array.from({ length: rows }, () => Array(cols).fill(" "));
    for (const [, x, y, fill, length, end] of drawn.matchAll(RUN)) {
        if (fill === C.dots) continue;
        const cells = Math.round(Number(length) / CHAR_W);
        const from = Math.round((Number(x) - PAD) / CHAR_W) - (end ? cells : 0);
        screen[(Number(y) - rowY(0)) / LINE_H].fill("#", from, from + cells);
    }
    const boxes = screen.flatMap((line, row) =>
        [...line.join("").matchAll(/#+/g)].map(({ 0: cells, index }) => {
            const w = +((cells.length + 1) * CHAR_W).toFixed(1); // half a cell more on each side
            return `M${colX(index - 0.5)} ${PAD + row * LINE_H}h${w}v${LINE_H}h-${w}z`;
        }),
    );
    return `<path d="${boxes.join("")}" fill="${C.bg}"/>`;
}

/**
 * A horizontal rule, mid-line.
 * @param {number} from the column it starts at
 * @param {number} to the column it ends at
 * @param {number} row
 * @returns {string} a `<line>` element
 */
export function rule(from, to, row) {
    const y = rowY(row) - 5; // mid-line, for lowercase text
    return `<line x1="${colX(from)}" x2="${colX(to)}" y1="${y}" y2="${y}" stroke="${C.border}" stroke-width="1.5"/>`;
}

/**
 * `user@host`, in the distro's colour.
 * @param {Who} who
 * @param {number} col the column it starts at
 * @param {number} row
 * @returns {string} its `<text>` elements
 */
export function userAtHost(who, col, row) {
    const at = col + width(who.user);
    return [run(col, row, who.user, C.accent), run(at, row, "@", C.text), run(at + 1, row, who.host, C.accent)].join(
        "\n",
    );
}

/**
 * Where a prompt's command starts.
 * @param {Who} who
 * @returns {number} the column after `user@host ~ $ `
 */
const typedFrom = (who) => width(`${who.user}@${who.host} ~ $ `);

/**
 * A prompt line: `user@host ~ $ command  # comment`.
 * @param {Who} who
 * @param {number} row
 * @param {string} command what was typed; "" for an empty prompt
 * @param {object} [options]
 * @param {boolean} [options.cursor=false] end the line with a blinking cursor
 * @param {string} [options.comment] a shell comment after the command, without its `#`
 * @returns {string} the line's `<text>` elements
 */
export function prompt(who, row, command, { cursor = false, comment } = {}) {
    // the columns where each part starts
    const dollar = width(`${who.user}@${who.host} `);
    const typed = typedFrom(who);
    const end = typed + width(command);

    return [
        userAtHost(who, 0, row),
        run(dollar, row, "~ $", C.muted),
        run(typed, row, command, C.text),
        comment && run(end + 2, row, `# ${comment}`, C.muted),
        cursor && run(end, row, "_", C.accent, { cls: "blink" }),
    ]
        .filter(Boolean)
        .join("\n");
}

/**
 * A command's entrance: it is typed, key by key, and then what it printed
 * appears line by line. Nothing on the card is animated for it: two
 * covers in the card's own colour sit on top and step out of the way, one
 * across the command and one down the output, and a cursor rides the first.
 * Without animations, or under prefers-reduced-motion, the covers are not
 * there and the card is simply whole.
 * @param {object} typed
 * @param {number} typed.from the column the command starts at
 * @param {number} typed.row the row it is on
 * @param {number} typed.keys how many characters are typed
 * @param {number} typed.end the row after the last one it prints
 * @param {number} typed.cardW how wide the card is, in pixels
 * @param {number} typed.wait seconds before the first key
 * @param {number} [typed.shown] seconds before its prompt is there
 * @param {string} [typed.id] what sets its classes apart from those of another
 *   command on the same card
 * @returns {{ body: string, css: string, done: number }} the covers and the
 *   cursor, to draw over everything else, the CSS that moves them, and how many
 *   seconds pass until all it printed is there
 */
function entrance({ from, row, keys, end, cardW, wait, shown = 0, id = "" }) {
    const sec = (n) => `${+n.toFixed(2)}s`;
    const typing = Math.min(keys * KEY_S, TYPING_MAX_S);
    const enter = wait + typing + ENTER_S; // when the command runs
    const lines = end - row - 1; // every line under the command
    const printing = lines * LINE_S;

    const typedW = +(keys * CHAR_W).toFixed(1);
    const typedEnd = +(colX(from) + typedW).toFixed(1);
    const top = PAD + (row + 1) * LINE_H;
    const bottom = PAD + end * LINE_H;
    const side = PAD - 10; // past the text, for what glows; short of the border
    return {
        body: [
            `<rect class="typing${id}" x="${colX(from)}" y="${PAD + row * LINE_H}" width="${typedW}" height="${LINE_H}" fill="${C.bg}"/>`,
            run(from, row, "_", C.accent, { cls: `caret${id}` }),
            `<rect class="printing${id}" x="${side}" y="${top}" width="${cardW - side * 2}" height="${bottom - top}" fill="${C.bg}"/>`,
        ].join("\n"),
        // each cover shrinks away from the edge it is pinned to, a character
        // or a line at a time; where it ends up is where it rests: gone
        css: `
  .typing${id} { transform: scaleX(0); transform-origin: ${typedEnd}px 0; animation: typing${id} ${sec(typing)} steps(${keys}) ${sec(wait)} backwards; }
  @keyframes typing${id} { from { transform: scaleX(1); } }
  .caret${id} { opacity: 0; animation: caret-on${id} ${sec(enter - shown)} steps(1)${shown ? ` ${sec(shown)}` : ""}, caret-go${id} ${sec(typing)} steps(${keys}) ${sec(wait)} both; }
  @keyframes caret-on${id} { from, to { opacity: 1; } }
  @keyframes caret-go${id} { to { transform: translateX(${typedW}px); } }
  .printing${id} { transform: scaleY(0); transform-origin: 0 ${bottom}px; animation: printing${id} ${sec(printing)} steps(${lines}) ${sec(enter)} backwards; }
  @keyframes printing${id} { from { transform: scaleY(1); } }
  @media (prefers-reduced-motion: reduce) {
    .typing${id}, .caret${id}, .printing${id} { animation: none; }
  }`,
        done: enter + printing,
    };
}

/**
 * The card itself: a dark, bordered terminal where one command was run. Its
 * first line is the prompt with the command, typed as the card loads; `body`
 * is what the command printed, from the line after. If there was another one
 * `before`, that is typed first, and `body` has what both of them printed.
 * @param {object} card
 * @param {Who} card.who whose terminal it is
 * @param {string} card.command what was typed
 * @param {string} [card.comment] a shell comment after the command, without its `#`
 * @param {number} [card.wait] seconds before the first key
 * @param {{ command: string, rows: number }} [card.before] a command that was
 *   run before that one, and how many lines it takes: its prompt, what it
 *   printed and a blank one
 * @param {number} [card.cols] how many columns wide it is
 * @param {number} card.rows how many lines tall it is, the prompt included
 * @param {string} card.body the elements drawn under the prompt
 * @param {string} card.label what a screen reader gets instead of the drawing
 * @param {string} [card.css] whatever the card animates beyond its entrance
 *   and the cursor; it must hold still under prefers-reduced-motion on its own
 * @param {import("./snow.mjs").Mound[]} [card.mounds] what the snow piles up
 *   into on top of it: with them it snows once the card has printed, without
 *   them there is no snow at all
 * @param {number} [card.gap] room to leave over it, in pixels
 * @param {number} [card.after] how tall the image it is stacked under is, in
 *   pixels: the snow that leaves that one goes on falling here
 * @returns {string} the whole `<svg>` document
 */
export function card({
    who,
    command,
    comment,
    wait = WAIT_S,
    before,
    cols = COLS,
    rows,
    body,
    label,
    css = "",
    mounds,
    gap = 0,
    after = 0,
}) {
    const cardW = Math.round(cols * CHAR_W + PAD * 2);
    const height = PAD * 2 + rows * LINE_H;
    const keys = width(command) + (comment ? width(`  # ${comment}`) : 0);
    const from = typedFrom(who);
    const row = before?.rows ?? 0; // the prompt's
    // the first command prints down to the prompt of the second
    const first =
        before && entrance({ from, row: 0, keys: width(before.command), end: row + 1, cardW, wait, id: "-first" });
    const starts = first ? first.done + READ_S : wait;
    const last = entrance({ from, row, keys, end: rows, cardW, wait: starts, shown: first?.done });
    const covers = [first?.body, last.body].filter(Boolean).join("\n");
    const text = [before && prompt(who, 0, before.command), prompt(who, row, command, { comment }), body]
        .filter(Boolean)
        .join("\n");
    const above = gap + (mounds ? HEADROOM : 0);
    const snow = mounds && snowOn({ width: cardW, height, above, after, mounds, from: last.done });
    // with snow, the text goes in a group of its own: the CSS of what a card
    // draws may count siblings, and the snow is not one of them
    const layers = snow
        ? [snow.behind, cellsBehind(text, rows, cols), `<g>\n${text}\n</g>`, covers, snow.over]
        : [text, covers];
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 ${-above} ${cardW} ${height + above}" width="${cardW}" height="${height + above}" role="img" aria-label="${esc(label)}" font-family="${FONT}" font-size="${FONT_SIZE}">
<style>
  text { white-space: pre; }
  .blink { animation: blink 1.1s steps(1) infinite; }
  @keyframes blink { 50% { opacity: 0; } }
  @media (prefers-reduced-motion: reduce) {
    .blink { animation: none; }
  }${first?.css ?? ""}${last.css}${css}${snow?.css ?? ""}
</style>
<rect x="0.75" y="0.75" width="${cardW - 1.5}" height="${height - 1.5}" rx="10" fill="${C.bg}" stroke="${C.border}" stroke-width="1.5"/>
${layers.join("\n")}
</svg>
`;
}

/**
 * How tall a card is, the room over it included.
 * @param {string} svg from `card`
 * @returns {number} in pixels
 */
export const heightOf = (svg) => Number(svg.match(/ height="(\d+)"/)[1]);
