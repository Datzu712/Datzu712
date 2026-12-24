// Renders the profile README's two terminal cards into assets/.
//
//   GITHUB_TOKEN=$(gh auth token) node scripts/render.mjs
//
// The workflow (.github/workflows/readme.yml) runs it on a schedule, so the
// uptime and the GitHub numbers stay current. No dependencies: Node 20.11+.
//
// NOW=2026-07-01 renders them as they would be on that day: from December 1 to
// January 6 they are dressed for Christmas.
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

const first = fastfetch(stats, now);
const second = projectList(now, heightOf(first)); // the README stacks them in this order

mkdirSync(assets, { recursive: true });
writeFileSync(join(assets, "fastfetch.svg"), first);
writeFileSync(join(assets, "projects.svg"), second);
console.log("rendered", JSON.stringify(stats));
