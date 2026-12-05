# React + Vite

## Search engine configuration

Set `VITE_SITE_URL` in the production frontend environment to FINOTE's canonical HTTPS origin (for example, `https://finote.example.com`, with no path). Vercel deployments can use `VERCEL_PROJECT_PRODUCTION_URL` when `VITE_SITE_URL` is not set. A production build creates static HTML shells with page-specific metadata for public routes and generates `sitemap.xml` and `robots.txt`; without a configured origin, the sitemap is omitted rather than publishing placeholder URLs.

Public page titles and descriptions are managed with `src/hooks/useSeo.js`. Private workspace pages and password reset are marked `noindex, nofollow`; the sitemap includes only public pages.

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
