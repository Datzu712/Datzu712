// Card 1: `fastfetch`. The logo on the left, and on the right a panel of
// `key: ........ value` rows in four blocks: about, Reads, GitHub, Contact.
// On the narrow one, for phones, the panel goes under the logo.
import { about, christmas, contact, profile, reads } from "../content.mjs";
import { archLogo } from "../lib/arch-logo.mjs";
import { EQUALIZER_COLS, barGraph, equalizer, equalizerCss, star, starCss, swatch } from "../lib/glyphs.mjs";
import { shimmer } from "../lib/shimmer.mjs";
import { C, COLS, NARROW_COLS, balanced, card, rule, run, userAtHost, width, wrap } from "../lib/term.mjs";
import { local, monthDay, plural, span } from "../lib/time.mjs";

const CELL_GAP = 3; // " | " between two cells on one line
const TURN_S = 5; // how long each value of a rotating row shows, in seconds
const SWATCH_COLS = 3; // how wide one colour of the palette is
// The colours fastfetch ends with: here the card's own, darkest to lightest
// and then the ones that mean something, not a terminal's sixteen.
const PALETTE = [C.border, C.dots, C.muted, C.body, C.text, C.accent, C.glint, C.green];

// At Christmas the logo is the tree: it has the shape already, so all it needs
// is its lights, which take the place of the glint, and a star on top.
const LIGHTS = ["#ff5a4f", C.green, C.glint];
const TIP = 19.5; // the column of the logo its tip is over

/**
 * Where things go on the card.
 * @typedef {object} Layout
 * @property {boolean} narrow one thing under the other: no room for two side by side
 * @property {number} logo the first column of the logo: it is 38 wide
 * @property {number} left the first column of the panel
 * @property {number} right its right edge, and the card's
 * @property {import("../lib/snow.mjs").Mound[]} mounds where the snow piles up, at Christmas
 */

/** @type {Layout} */
const WIDE = {
    narrow: false,
    logo: 0,
    left: 42,
    right: COLS,
    mounds: [
        { at: 110, spread: 120, height: 30 },
        { at: 200, spread: 60, height: 6 },
        { at: 508, spread: 14, height: 6 },
        { at: 583, spread: 16, height: 8 },
        { at: 832, spread: 74, height: 33 },
        { at: 947, spread: 40, height: 9 },
    ],
};

/** @type {Layout} */
const NARROW = {
    narrow: true,
    logo: 1,
    left: 0,
    right: NARROW_COLS,
    mounds: [
        { at: 74, spread: 70, height: 26 },
        { at: 158, spread: 34, height: 6 },
        { at: 262, spread: 14, height: 5 },
        { at: 366, spread: 52, height: 31 },
        { at: 420, spread: 24, height: 7 },
    ],
};

/**
 * `key: ......`, the dots stopping a space short of where the value starts.
 * @param {number} from the column the key starts at
 * @param {number} to the column the value ends at
 * @param {number} row
 * @param {string} key
 * @param {number} valueWidth how many columns the value takes
 * @returns {string} the key and its dots, as `<text>` elements
 * @throws {Error} if the value leaves no room for the dots
 */
function keyAndDots(from, to, row, key, valueWidth) {
    const label = `${key}:`;
    const dotsFrom = from + width(label) + 1;
    const dots = to - valueWidth - 1 - dotsFrom;
    if (dots < 1) throw new Error(`content.mjs: the value of "${key}" is ${1 - dots} too long for its row`);
    return [run(from, row, label, C.accent), run(dotsFrom, row, ".".repeat(dots), C.dots)].join("\n");
}

/**
 * Runs that take turns in the same place: each fades in, holds and fades
 * out, one after another, on a loop. Under prefers-reduced-motion only the
 * first shows. One set per card: the class is not scoped.
 * @param {string[]} runs the `<text>` elements, drawn on top of each other
 * @returns {{ body: string, css: string }} the wrapped runs, and the CSS for
 *   the card's `<style>` that animates them
 */
function takingTurns(runs) {
    const share = 100 / runs.length; // one run's part of the loop, in %
    return {
        body: runs.map((r, i) => `<g class="band" style="animation-delay:${i * TURN_S}s">${r}</g>`).join("\n"),
        css: `
  .band { opacity: 0; animation: band ${runs.length * TURN_S}s linear infinite; }
  @keyframes band {
    0% { opacity: 0; } 1% { opacity: 1; }
    ${(share - 1).toFixed(2)}% { opacity: 1; } ${share.toFixed(2)}% { opacity: 0; }
    100% { opacity: 0; }
  }
  @media (prefers-reduced-motion: reduce) {
    .band { animation: none; }
    .band:first-of-type { opacity: 1; }
  }`,
    };
}

/**
 * The panel to the right of the logo. It is written top to bottom: each
 * method draws at the current row and moves on to the next.
 * @param {string[]} out where the drawn elements are pushed
 * @param {number} startRow the row of its first line
 * @param {Layout} layout
 */
function panel(out, startRow, { narrow, left, right }) {
    let row = startRow;
    let css = "";
    /** how many columns are left for a value next to `key: . ` */
    const room = (/** @type {string} */ key) => right - left - width(`${key}: . `);
    return {
        /** the next free row: once the panel is written, how tall the card is */
        get row() {
            return row;
        },
        /** the CSS its moving rows need */
        get css() {
            return css;
        },
        /** `user@host` and a rule to the edge */
        header() {
            const name = `${profile.user}@${profile.host}`;
            out.push(userAtHost(profile, left, row), rule(left + width(name) + 1, right, row));
            row += 1;
        },
        /**
         * Starts a block: a blank line, then its title and a rule to the edge.
         * @param {string} title
         */
        section(title) {
            row += 1;
            out.push(run(left, row, title, C.text), rule(left + width(title) + 1, right, row));
            row += 1;
        },
        /**
         * `key: ........ value`, the value flush right. On a narrow card, what
         * does not fit goes on under it.
         * @param {string} key
         * @param {string} value
         * @param {string} [valueFill] the value's colour
         */
        field(key, value, valueFill = C.text) {
            const lines = narrow ? wrap(value, right - left, room(key)) : [value];
            out.push(keyAndDots(left, right, row, key, width(lines[0])));
            for (const line of lines) {
                out.push(run(right, row, line, valueFill, { end: true }));
                row += 1;
            }
        },
        /**
         * `key: ........ ♪ track` and an equalizer: the tracks take turns in
         * the same place, and the equalizer never stops. On a narrow card they
         * are all under the key if one of them is too long to be beside it.
         * @param {string} key
         * @param {string[]} tracks
         */
        playing(key, tracks) {
            const titles = tracks.map((track) => `♪ ${track}`);
            const bars = right - EQUALIZER_COLS; // the equalizer's first column
            const taken = Math.max(...titles.map(width)) + 1 + EQUALIZER_COLS;
            const under = narrow && taken > room(key);
            out.push(keyAndDots(left, right, row, key, under ? 0 : taken));
            if (under) row += 1;
            const turns = takingTurns(titles.map((title) => run(bars - 1, row, title, C.text, { end: true })));
            out.push(turns.body, equalizer(bars, row, C.text));
            css += turns.css + equalizerCss;
            row += 1;
        },
        /**
         * A line of bars, one per value, from edge to edge.
         * @param {number[]} values
         */
        graph(values) {
            out.push(barGraph(left, row, right - left, values, C.green, C.dots));
            row += 1;
        },
        /**
         * A blank line, then blocks of colour side by side.
         * @param {string[]} colours
         */
        palette(colours) {
            row += 1;
            colours.forEach((colour, i) => out.push(swatch(left + i * SWATCH_COLS, row, SWATCH_COLS, colour)));
            row += 1;
        },
        /**
         * Several short `key: .. value` pairs on one line, in equal parts. On a
         * narrow card, each on a line of its own.
         * @param {[key: string, value: string][]} pairs
         */
        cells(pairs) {
            if (narrow) {
                for (const [key, value] of pairs) this.field(key, value);
                return;
            }
            const part = (right - left) / pairs.length;
            pairs.forEach(([key, value], i) => {
                const last = i === pairs.length - 1;
                const from = Math.round(left + i * part);
                const to = Math.round(left + (i + 1) * part) - (last ? 0 : CELL_GAP);
                out.push(keyAndDots(from, to, row, key, width(value)), run(to, row, value, C.text, { end: true }));
                if (!last) out.push(run(to + 1, row, "|", C.dots));
            });
            row += 1;
        },
    };
}

/**
 * Renders the fastfetch card.
 * @param {import("../github.mjs").Stats} stats the numbers in its GitHub block
 * @param {Date} now the moment it is rendered: the uptime is counted to it
 * @param {object} [options]
 * @param {boolean} [options.narrow=false] the one for phones
 * @returns {string} the card, as an SVG document
 */
export function fastfetch(stats, now, { narrow = false } = {}) {
    const layout = narrow ? NARROW : WIDE;
    const today = local(now);
    const out = [];

    // a phone gets a word before anything else, from a command of its own
    const why = narrow ? balanced(profile.phoneWhy, layout.right) : [];
    why.forEach((line, i) => out.push(run(0, i + 1, line, C.text)));
    const start = narrow ? why.length + 2 : 0; // the row of the prompt: after that and a blank line

    // the comment goes after the command, or under it where it does not fit
    const under = narrow ? balanced(profile.fastfetchComment, layout.right - 2).map((line) => `# ${line}`) : [];
    under.forEach((line, i) => out.push(run(0, start + i + 1, line, C.muted)));

    const top = start + under.length + 2; // under the prompt and a blank line
    const starRows = christmas ? 1 : 0; // what the star on the logo takes, over it
    const info = panel(out, narrow ? top + starRows + archLogo.length + 1 : top, layout);

    info.header();
    const age = span(profile.born, today);
    const coding = span(profile.codingSince, today);
    const computed = {
        // an Arch kernel string: the version is the years coding
        Kernel: `fullstack ${coding.y}.0-arch1`,
        Uptime: `${plural(age.y, "year")}, ${plural(age.m, "month")}, ${plural(age.d, "day")}`,
    };
    for (const [key, value] of about) {
        // a list is what is playing: the bands take turns, as they do on the site
        if (Array.isArray(value)) info.playing(key, value);
        else info.field(key, value ?? computed[key]);
    }

    info.section("Reads");
    for (const [key, value] of reads) info.field(key, value);

    info.section("GitHub");
    info.cells([
        ["Repos", String(stats.repos)],
        ["Stars", String(stats.stars)],
        ["Followers", String(stats.followers)],
    ]);
    info.field("Contributions", `${stats.contributions.toLocaleString("en-US")} in the last year`);
    info.graph(stats.weeks); // that year week by week, this week last
    if (stats.lastPush) {
        info.field("Last push", `${stats.lastPush.repo}, ${monthDay(local(new Date(stats.lastPush.at)))}`);
    }

    info.section("Contact");
    for (const [key, value] of contact) info.field(key, value, key === "Web" ? C.accent : C.text);
    info.palette(PALETTE);

    const rows = info.row;

    // the logo, centred against the panel or on top of it, shimmering as it does
    // on the site
    const logoTop = narrow ? top + starRows : top + Math.max(0, Math.round((rows - top - archLogo.length) / 2));
    const lines = archLogo.map((line) => " ".repeat(layout.logo) + line);
    const logo = shimmer(lines, logoTop, C.accent, christmas ? LIGHTS : C.glint);
    out.push(logo.body);
    if (christmas) out.push(star(layout.logo + TIP, logoTop - 1, C.glint, C.accent));

    const written = [...about, ...reads, ...contact].filter(([, value]) => typeof value === "string");
    const label = `fastfetch for ${profile.name}. ` + written.map(([key, value]) => `${key}: ${value}`).join(". ");
    return card({
        who: profile,
        command: "fastfetch",
        comment: narrow ? undefined : profile.fastfetchComment,
        before: narrow ? { command: "echo $WHY", rows: start } : undefined,
        cols: layout.right,
        rows,
        body: out.join("\n"),
        label,
        css: info.css + logo.css + (christmas ? starCss : ""),
        mounds: christmas ? layout.mounds : undefined,
    });
}
