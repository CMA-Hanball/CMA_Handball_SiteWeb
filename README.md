# CMA Handball — Official Web Platform (`aubervilliershandball.fr`)

Official static web platform for **Club Municipal d'Aubervilliers de Handball (CMA Handball)** — Association Loi 1901 (RNA `W931009336` | SIRET `534 148 473 00018` | FFHandball Affiliation `5893008`).

Built for **€0/month recurring operational cost** using Astro 5 (SSG), Tailwind CSS 3.4, GitHub Pages, GitHub Actions, Pages CMS, HelloAsso, and Brevo.

---

## Architecture Overview

| Layer | Technology | Purpose |
| --- | --- | --- |
| **Static Site Generator** | Astro 5 + TypeScript (strict) | Zero-runtime static HTML/CSS generation (`output: 'static'`) |
| **Design System** | Tailwind CSS 3.4 + `@tailwindcss/typography` | Municipal Aubervilliers Navy (`#1D2B64`), Crimson (`#E11D48`), `Barlow Condensed`, `Plus Jakarta Sans`, `JetBrains Mono` |
| **Volunteer CMS Wrapper** | Pages CMS (`.pages.yml` on `app.pagescms.org`) | Strictly French no-code admin interface writing commits directly to GitHub |
| **FFHandball Data Sync** | `scripts/fetch-ffhb.mjs` + `.github/workflows/sync-ffhb.yml` | Nightly 03:00 UTC sync for N1F Poule 2 (Competition `32608`, Poule `191235`) |
| **Hosting & CI/CD** | GitHub Pages + `.github/workflows/deploy.yml` | Automated build & HTTPS edge delivery on every `main` push |
| **Ticketing & Memberships** | HelloAsso | Fee-free association widgets & campaign links editable via Pages CMS |
| **Newsletter** | Brevo | RGPD-compliant subscription form editable via Pages CMS |

---

## Local Development

```bash
npm install
npm run dev       # Starts local dev server at http://localhost:4321
npm run build     # Runs `astro check` + static production build into ./dist
npm run preview   # Previews production build locally
npm run sync:ffhb # Manually runs the FFHandball N1F scraper script
```

---

## Volunteer CMS Wrapper (Pages CMS)

All non-technical content management is defined in [`.pages.yml`](./.pages.yml) and documented in French in [`GUIDE_BENEVOLES.md`](./GUIDE_BENEVOLES.md):

1. Open [https://app.pagescms.org](https://app.pagescms.org) and sign in with GitHub.
2. Select repository `CMA-Hanball/CMA_Handball_SiteWeb` (branch `main`).
3. Invite club contacts via **Collaborators** (email Magic Links — no GitHub account required for volunteers).
4. Volunteers can immediately:
   - Swap the club crest/logo, favicon, hero backdrop, Press Kit `.ZIP`, Sponsorship `.PDF`, and HelloAsso/Brevo links under **Identité Visuelle, Logos & Liens** (`src/content/config_identite/general.json`).
   - Add, edit, or delete player & coach bios under **Joueuses, Joueurs & Staff (Bios)** (`src/content/joueurs_staff/`).
   - Publish news, matchday cultural events, match ticket overrides, teams, 1945 timeline eras, photo albums, sponsors, and press releases.
   - Upload images and PDFs into structured media libraries (`public/images/uploads`, `public/images/brand`, `public/images/archives`, `public/images/partners`, `public/documents`).

### Dynamic Logo / Rebrand Fallback Safety

`src/components/BrandLogo.astro` and `src/utils/branding.ts` resolve logos in strict priority order:
1. `blasonBlancActif` (when rendering on dark navy surfaces, if uploaded)
2. `logoPrincipalActif` (when the club uploads its new crest/logo in Pages CMS)
3. `blasonTemporaire1945` (`/images/brand/crest-1945-temp.jpg`, the uploaded current crest)

An inline `onerror` handler guarantees fallback to `/images/brand/crest-1945-temp.jpg` even if a filename is mistyped or removed, so logo changes never break site rendering.

---

## Deployment & OVHcloud DNS Cutover Matrix (`aubervilliershandball.fr`)

### GitHub Repository Settings
1. Go to **Settings → Pages** and set **Source** to **GitHub Actions**.
2. **Team Preview URL (active by default)**: `https://cma-hanball.github.io/CMA_Handball_SiteWeb/`.
3. **Production Cutover to `aubervilliershandball.fr`**: Once OVHcloud DNS propagates, add `public/CNAME` containing `aubervilliershandball.fr`, set `CUSTOM_DOMAIN=true` in `.github/workflows/deploy.yml` (or change the default in `astro.config.mjs`), and enable **Enforce HTTPS** under **Settings → Pages**.

### OVHcloud DNS Zone Configuration (Strict Web / Mail Isolation)

| Type | Host / Subdomain | Priority | Target / Value | Purpose |
| --- | --- | --- | --- | --- |
| `A` | `@` | — | `185.199.108.153` | GitHub Pages CDN IP 1 |
| `A` | `@` | — | `185.199.109.153` | GitHub Pages CDN IP 2 |
| `A` | `@` | — | `185.199.110.153` | GitHub Pages CDN IP 3 |
| `A` | `@` | — | `185.199.111.153` | GitHub Pages CDN IP 4 |
| `CNAME` | `www` | — | `cma-hanball.github.io.` | Canonical `www` redirect |
| `MX` | `@` | `1` | `ASPMX.L.GOOGLE.COM.` | Google Workspace Primary Mail |
| `MX` | `@` | `5` | `ALT1.ASPMX.L.GOOGLE.COM.` | Google Workspace Backup 1 |
| `MX` | `@` | `5` | `ALT2.ASPMX.L.GOOGLE.COM.` | Google Workspace Backup 2 |
| `MX` | `@` | `10` | `ALT3.ASPMX.L.GOOGLE.COM.` | Google Workspace Backup 3 |
| `MX` | `@` | `10` | `ALT4.ASPMX.L.GOOGLE.COM.` | Google Workspace Backup 4 |
| `TXT` | `@` | — | `v=spf1 include:_spf.google.com ~all` | SPF Email Security |
| `TXT` | `google._domainkey` | — | `v=DKIM1; k=rsa; p=<Google-DKIM-Key>` | DKIM Signature |
| `TXT` | `_dmarc` | — | `v=DMARC1; p=quarantine; rua=mailto:dmarc@aubervilliershandball.fr` | DMARC Protection |
