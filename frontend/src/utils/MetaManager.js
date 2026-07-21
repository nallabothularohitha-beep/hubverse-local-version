/**
 * MetaManager.js
 * Surgically updates document head for Social Media Previews (OG Tags).
 */

class MetaManager {
  static update(config = {}) {
    const {
      title = "Hubverse | The Event Command Center",
      description = "Experience the next generation of campus events.",
      image = "https://hubverse-8d4e2.web.app/og-default.png",
      url = window.location.href,
      type = "website"
    } = config;

    // 1. Update Standard Tags
    document.title = title;
    this._setMeta('description', description);

    // 2. OpenGraph (Facebook, WhatsApp, LinkedIn)
    this._setMeta('og:title', title, 'property');
    this._setMeta('og:description', description, 'property');
    this._setMeta('og:image', image, 'property');
    this._setMeta('og:url', url, 'property');
    this._setMeta('og:type', type, 'property');

    // 3. Twitter Cards
    this._setMeta('twitter:card', 'summary_large_image');
    this._setMeta('twitter:title', title);
    this._setMeta('twitter:description', description);
    this._setMeta('twitter:image', image);

    console.debug("🎨 Meta Engine: Dynamic SEO tags updated for social sharing.");
  }

  static _setMeta(name, content, attr = 'name') {
    if (!content) return;
    let el = document.querySelector(`meta[${attr}="${name}"]`);
    if (!el) {
      el = document.createElement('meta');
      el.setAttribute(attr, name);
      document.head.appendChild(el);
    }
    el.setAttribute('content', content);
  }
}

export default MetaManager;
