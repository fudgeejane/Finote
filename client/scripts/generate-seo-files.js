import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { loadEnv } from "vite";

const clientDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outputDirectory = path.join(clientDirectory, "dist");
const env = loadEnv("production", clientDirectory, "");
const configuredSiteUrl =
  process.env.VITE_SITE_URL ||
  env.VITE_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL || env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL || env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "");

let siteUrl = "";
if (configuredSiteUrl) {
  const parsedUrl = new URL(configuredSiteUrl);
  if (parsedUrl.protocol !== "https:" || parsedUrl.pathname !== "/" || parsedUrl.search || parsedUrl.hash) {
    throw new Error("VITE_SITE_URL must be an HTTPS origin without a path, query, or hash.");
  }
  siteUrl = parsedUrl.origin;
}

const pages = [
  {
    route: "/",
    title: "Finote — Notes, Flashcards & Study Tools for Students",
    description:
      "Organize class notes, create flashcards and practice exams, and track your study progress with Finote.",
  },
  {
    route: "/contact",
    title: "Contact Finote",
    description: "Get in touch with the Finote team for help, questions, or feedback.",
  },
  {
    route: "/terms-of-service",
    title: "Terms of Service | Finote",
    description:
      "Guidelines for using Finote responsibly, protecting your account, and understanding service availability.",
  },
  {
    route: "/privacy-policy",
    title: "Privacy Policy | Finote",
    description:
      "Information about Finote's data practices, including collection, use, storage, sharing, and user choices.",
  },
  {
    route: "/forgot-password",
    title: "Reset your password | Finote",
    description: "Reset the password for your Finote account.",
    noIndex: true,
  },
];

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function setMeta(html, attribute, name, content) {
  const tag = `<meta ${attribute}="${name}" content="${escapeHtml(content)}" />`;
  const pattern = new RegExp(`<meta\\s+${attribute}="${name}"[^>]*\\/?>`);
  if (pattern.test(html)) return html.replace(pattern, tag);
  return html.replace("</head>", `  ${tag}\n</head>`);
}

function createPageHtml(template, page) {
  let html = template.replace(
    /<title>[\s\S]*?<\/title>/,
    `<title>${escapeHtml(page.title)}</title>`
  );
  html = setMeta(html, "name", "description", page.description);
  html = setMeta(html, "name", "robots", page.noIndex ? "noindex, nofollow" : "index, follow");
  html = setMeta(html, "property", "og:title", page.title);
  html = setMeta(html, "property", "og:description", page.description);
  html = setMeta(html, "name", "twitter:title", page.title);
  html = setMeta(html, "name", "twitter:description", page.description);
  html = html.replace(/<link\s+rel="canonical"[^>]*\/?>\s*/g, "");
  html = html.replace(/<meta\s+property="og:url"[^>]*\/?>\s*/g, "");
  html = html.replace(/<meta\s+property="og:image"[^>]*\/?>\s*/g, "");

  if (siteUrl) {
    const url = `${siteUrl}${page.route}`;
    const tags = [
      `<link rel="canonical" href="${url}" />`,
      `<meta property="og:url" content="${url}" />`,
      `<meta property="og:image" content="${siteUrl}/Finote.png" />`,
    ];
    html = html.replace("</head>", `  ${tags.join("\n  ")}\n</head>`);
  }
  return html;
}

const template = await readFile(path.join(outputDirectory, "index.html"), "utf8");
await writeFile(
  path.join(outputDirectory, "index.html"),
  createPageHtml(template, pages[0])
);
for (const page of pages.slice(1)) {
  const pageDirectory = path.join(outputDirectory, page.route.slice(1));
  await mkdir(pageDirectory, { recursive: true });
  await writeFile(path.join(pageDirectory, "index.html"), createPageHtml(template, page));
}

const robots = [
  "User-agent: *",
  "Allow: /",
  ...(siteUrl ? [`Sitemap: ${siteUrl}/sitemap.xml`] : []),
  "",
].join("\n");

await mkdir(outputDirectory, { recursive: true });
await writeFile(path.join(outputDirectory, "robots.txt"), robots);

if (siteUrl) {
  const urls = pages
    .filter((page) => !page.noIndex)
    .map((page) => `  <url><loc>${siteUrl}${page.route}</loc></url>`)
    .join("\n");
  const sitemap = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    urls,
    "</urlset>",
    "",
  ].join("\n");
  await writeFile(path.join(outputDirectory, "sitemap.xml"), sitemap);
  console.info(`Generated sitemap.xml for ${siteUrl}`);
} else {
  console.info("VITE_SITE_URL is not set; sitemap.xml was not generated.");
}
