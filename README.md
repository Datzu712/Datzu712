<!-- The two cards are rendered by scripts/render.mjs and refreshed by
     .github/workflows/readme.yml: edit the script, not the SVGs.
     Up to 600px, a phone, the browser takes the narrow ones; the <source>
     only counts if it comes before the <img>.
     They share a paragraph, and align="top", to be stacked with nothing in
     between: at Christmas it snows from one into the other. -->

<p>
  <a href="https://juanes.meddyg.com">
    <picture>
      <source media="(max-width: 600px)" srcset="assets/fastfetch-narrow.svg" />
      <img src="assets/fastfetch.svg" width="100%" align="top" alt="fastfetch for Juan Esteban Sánchez: software engineer and architect, CTO at Meddyg, in Costa Rica. Reads OAuth2, OIDC, FHIR R5, SMART on FHIR and HL7. Works in TypeScript with NestJS, React, PostgreSQL and Keycloak. Contact: juan@meddyg.com, juanes.meddyg.com" />
    </picture>
  </a>
  <a href="https://juanes.meddyg.com/#work">
    <picture>
      <source media="(max-width: 600px)" srcset="assets/projects-narrow.svg" />
      <img src="assets/projects.svg" width="100%" align="top" alt="Projects: NGDose and Radiation Group (production), HIX (public draft, open source), HIX HIE (first release), Nodecord (released, open source), Fidechat (work in progress, open source), Mind &amp; Body (paused, open source)" />
    </picture>
  </a>
</p>
