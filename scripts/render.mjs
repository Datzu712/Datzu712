// Renders the profile README's two terminal cards into assets/, each of them
// twice: the one for a computer, and a narrow one that can be read on a phone.
//
//   GITHUB_TOKEN=$(gh auth token) node scripts/render.mjs
//
// The workflow (.github/workflows/readme.yml) runs it on a schedule, so the
// uptime and the GitHub numbers stay current. No dependencies: Node 20.11+.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { fastfetch } from "./cards/fastfetch.mjs";
import { projectList } from "./cards/projects.mjs";
import { LOGIN } from "./content.mjs";
import { fetchStats } from "./github.mjs";
import { heightOf } from "./lib/term.mjs";

const assets = join(import.meta.dirname, "..", "assets");
const now = process.env.NOW ? new Date(process.env.NOW) : new Date();
const stats = await fetchStats(LOGIN);

mkdirSync(assets, { recursive: true });
for (const narrow of [false, true]) {
    const first = fastfetch(stats, now, { narrow });
    const second = projectList(heightOf(first), { narrow }); // the README stacks them in this order
    const suffix = narrow ? "-narrow" : "";
    writeFileSync(join(assets, `fastfetch${suffix}.svg`), first);
    writeFileSync(join(assets, `projects${suffix}.svg`), second);
}
console.log("rendered", JSON.stringify(stats));
