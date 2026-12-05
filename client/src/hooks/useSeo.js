import { useEffect } from "react";

function updateMeta(attribute, key, content) {
  let element = document.head.querySelector(`meta[${attribute}="${key}"]`);
  if (!element) {
    element = document.createElement("meta");
    element.setAttribute(attribute, key);
    document.head.append(element);
  }
  element.setAttribute("content", content);
}

export default function useSeo({
  title,
  description,
  noIndex = false,
  canonicalPath,
}) {
  useEffect(() => {
    const siteOrigin = import.meta.env.VITE_SITE_URL || window.location.origin;
    const pageUrl = new URL(canonicalPath || window.location.pathname, siteOrigin).href;
    document.title = title;
    updateMeta("name", "description", description);
    updateMeta("name", "robots", noIndex ? "noindex, nofollow" : "index, follow");
    updateMeta("property", "og:title", title);
    updateMeta("property", "og:description", description);
    updateMeta("property", "og:url", pageUrl);
    updateMeta("property", "og:image", new URL("/Finote.png", siteOrigin).href);
    updateMeta("name", "twitter:title", title);
    updateMeta("name", "twitter:description", description);

    let canonical = document.head.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.rel = "canonical";
      document.head.append(canonical);
    }
    canonical.href = pageUrl;
  }, [canonicalPath, description, noIndex, title]);
}
