import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import tailwindcss from '@tailwindcss/vite'

function getSiteUrl(env) {
  const siteUrl =
    env.VITE_SITE_URL ||
    (env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${env.VERCEL_PROJECT_PRODUCTION_URL}`
      : "");
  if (!siteUrl) return "";

  const parsedUrl = new URL(siteUrl);
  if (parsedUrl.protocol !== "https:" || parsedUrl.pathname !== "/" || parsedUrl.search || parsedUrl.hash) {
    throw new Error("VITE_SITE_URL must be an HTTPS origin without a path, query, or hash.");
  }
  return parsedUrl.origin;
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const siteUrl = getSiteUrl(env);
  if (siteUrl) process.env.VITE_SITE_URL = siteUrl;

  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: "finote-seo-html",
        transformIndexHtml(html) {
          if (!siteUrl) return html;
          const tags = [
            `<link rel="canonical" href="${siteUrl}/" />`,
            `<meta property="og:url" content="${siteUrl}/" />`,
            `<meta property="og:image" content="${siteUrl}/Finote.png" />`,
          ];
          return html.replace("</head>", `${tags.join("\n")}\n</head>`);
        },
      },
    ],
    server: {
      proxy: { '/api': process.env.VITE_API_PROXY || 'http://localhost:5000' },
    },
  };
})
