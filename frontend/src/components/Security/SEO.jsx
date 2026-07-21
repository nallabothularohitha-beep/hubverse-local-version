import React, { useEffect } from "react";

const SEO = ({ title, description, image, url }) => {
  useEffect(() => {
    // 🏷️ UPDATE CORE META TAGS
    document.title = title ? `${title} | Hubverse` : "Hubverse | The Ultimate Event Hub";
    
    const toAbsolute = (path) => {
      if (!path) return undefined;
      try {
        return new URL(path, 'https://hubverse.in').href;
      } catch (e) {
        return path;
      }
    };

    const updateMeta = (selector, content) => {
      if (!content) return;
      const el = document.querySelector(selector);
      if (el) el.setAttribute("content", content);
    };

    updateMeta('meta[name="description"]', description);
    updateMeta('meta[property="og:title"]', title);
    updateMeta('meta[property="og:description"]', description);
    updateMeta('meta[property="og:image"]', toAbsolute(image));
    updateMeta('meta[property="og:url"]', url || window.location.href);
    updateMeta('meta[name="twitter:title"]', title);
    updateMeta('meta[name="twitter:description"]', description);
    updateMeta('meta[name="twitter:image"]', toAbsolute(image));

  }, [title, description, image, url]);

  return null;
};

export default SEO;
