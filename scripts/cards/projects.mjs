// Card 2: `ls -l projects/`. One line per project: status, name, what it is,
// and [open source] where the code is public. On the narrow one, for phones,
// what it is goes under its name.
import { christmas, profile, projects } from "../content.mjs";
import { liveDot, liveDotCss, spinner, spinnerCss } from "../lib/glyphs.mjs";
import { C, COLS, NARROW_COLS, balanced, card, prompt, run, width } from "../lib/term.mjs";

const NAME = 17; // column of the name
const LINE = 35; // column of the description
const OPEN = "[open\u00a0source]"; // one word, wherever the line breaks
// It is typed once the fastfetch card above it has printed, so the two read
// as one session: seconds before the first key. Not on the narrow one: a phone
// only gets to it by scrolling, and it would find it empty.
const WAIT_S = 3;
// The README stacks the two images with nothing in between, so that snow can
// fall from one into the other. The space that sets the cards apart is here.
const GAP = 24;

/** @typedef {import("../lib/snow.mjs").Mound} Mound */
/**
 * Where the snow piles up on this card, at Christmas.
 * @type {Mound[]}
 */
const MOUNDS = [
    { at: 60, spread: 50, height: 14 },
    { at: 299, spread: 15, height: 7 },
    { at: 359, spread: 13, height: 4 },
    { at: 628, spread: 96, height: 27 },
    { at: 718, spread: 60, height: 10 },
    { at: 957, spread: 36, height: 17 },
];
/**
 * And on the narrow one.
 * @type {Mound[]}
 */
const NARROW_MOUNDS = [
    { at: 40, spread: 36, height: 12 },
    { at: 196, spread: 62, height: 23 },
    { at: 268, spread: 40, height: 8 },
    { at: 402, spread: 28, height: 15 },
];

/**
 * The statuses that say something is happening right now carry a sign that
 * moves, inside the brackets: `[● production]`, `[⠋ wip]`. The rest hold still.
 * @type {Record<string, { draw: (col: number, row: number) => string, css: string }>}
 */
const SIGNS = {
    production: { draw: (col, row) => liveDot(col, row, C.green), css: liveDotCss },
    wip: { draw: (col, row) => spinner(col, row, C.text), css: spinnerCss },
};

/**
 * A status in its brackets, with its sign if it has one.
 * @param {string} status
 * @param {number} col the column it starts at
 * @param {number} row
 * @returns {string[]} its elements
 */
function badge(status, col, row) {
    const sign = SIGNS[status];
    if (!sign) return [run(col, row, `[${status}]`, C.muted)];
    // "[", the sign, a space, and the status from the fourth column
    return [run(col, row, "[", C.muted), sign.draw(col + 1, row), run(col + 3, row, `${status}]`, C.muted)];
}

/** how many columns `badge` takes */
const badgeWidth = (/** @type {string} */ status) => width(`[${status}]`) + (SIGNS[status] ? 2 : 0);

/**
 * Renders the project list card, from `projects` in content.mjs.
 * @param {number} after how tall the card over it is, in pixels: the snow goes
 *   on where that one ends
 * @param {object} [options]
 * @param {boolean} [options.narrow=false] the one for phones
 * @returns {string} the card, as an SVG document
 */
export function projectList(after, { narrow = false } = {}) {
    const cols = narrow ? NARROW_COLS : COLS;
    const out = [];
    let row = 2; // under the prompt and a blank line

    for (const { status, name, line, open } of projects) {
        if (narrow) {
            // the name and the status at the two ends of a line, what it is
            // under them, and [open source] at the end of that, flush right
            out.push(run(0, row, `${name}/`, C.text), ...badge(status, cols - badgeWidth(status), row));
            for (const part of balanced(open ? `${line} ${OPEN}` : line, cols)) {
                row += 1;
                const last = part.endsWith(OPEN);
                out.push(run(0, row, last ? part.slice(0, -OPEN.length).trimEnd() : part, C.body));
                if (last) out.push(run(cols, row, OPEN, C.green, { end: true }));
            }
            row += 2; // and a blank line
        } else {
            out.push(...badge(status, 0, row), run(NAME, row, `${name}/`, C.text), run(LINE, row, line, C.body));
            if (open) out.push(run(cols, row, "[open source]", C.green, { end: true }));
            row += 1;
        }
    }
    if (!narrow) row += 1;
    out.push(prompt(profile, row, "", { cursor: true }));
    row += 1;

    // of the signs it draws, each once
    const css = new Set(projects.map(({ status }) => SIGNS[status]?.css ?? ""));
    const label =
        "Projects. " +
        projects.map((p) => `${p.name} (${p.status}${p.open ? ", open source" : ""}): ${p.line}`).join(". ");
    return card({
        who: profile,
        command: "ls -l projects/",
        wait: narrow ? undefined : WAIT_S,
        cols,
        rows: row,
        body: out.join("\n"),
        label,
        css: [...css].join(""),
        mounds: christmas ? (narrow ? NARROW_MOUNDS : MOUNDS) : undefined,
        gap: GAP,
        after,
    });
}
