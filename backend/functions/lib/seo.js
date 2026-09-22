/**
 * lib/seo.js
 * Dynamic SEO Rendering for Social Media Previews (WhatsApp, Discord, etc.)
 */

const { onRequest } = require("firebase-functions/v2/https");
const { db, resolveEventRef } = require("./helpers");
const https = require("https");

let cachedHtml = null;
let lastCacheTime = 0;
const CACHE_TTL = 1 * 60 * 1000; // Reduce to 1 minute for faster propagation after deploy

/**
 * Fetch the base index.html from the live site with caching
 */
const fetchBaseHtml = () => {
  const now = Date.now();
  if (cachedHtml && (now - lastCacheTime < CACHE_TTL)) {
    return Promise.resolve(cachedHtml);
  }

  return new Promise((resolve, reject) => {
    // Add a timestamp to the URL to bypass any server-side cache
    https.get(`https://hubverse-8d4e2.web.app/index.html?t=${now}`, (res) => {
      let data = "";
      res.on("data", (chunk) => (data += chunk));
      res.on("end", () => {
        cachedHtml = data;
        lastCacheTime = now;
        resolve(data);
      });
      res.on("error", (err) => reject(err));
    });
  });
};

/**
 * Serves a dynamic meta-tag rich page for event sharing.
 * Replaces the static head of index.html with event-specific details.
 */
const shareEvent = onRequest({ cors: true, memory: "256MiB" }, async (req, res) => {
  const eventId = req.query.event;
  const userAgent = req.headers["user-agent"] || "";
  
  console.log(`🔍 SEO: Request for eventId: ${eventId} | UA: ${userAgent}`);
  
  const isCrawler = /WhatsApp|Telegram|Discord|facebookexternalhit|Twitterbot|Slackbot/i.test(userAgent);

  let title = "Hubverse | The Ultimate Event Hub";
  let description = "Discover and register for the best technical fests, cultural events, and professional workshops.";
  let imageUrl = "https://hubverse.in/og-image.jpg";
  let imageType = "image/jpeg";
  const baseUrl = "https://hubverse.in";
  let url = `${baseUrl}/event/register?event=${eventId || ''}`;

  // 1. Resolve Event Data (supports both events and fests)
  if (eventId) {
    try {
      const resolved = await resolveEventRef(eventId);
      if (resolved) {
        const data = resolved.data;
        title = `${data.title || data.name || "Join Event"} | Hubverse`;
        const rawDesc = data.description || "";
        description = rawDesc.replace(/<[^>]*>/g, '').substring(0, 160).trim() || description;
        if (description.length >= 160) description += "...";

        const rawPoster = data.poster || data.posterUrl || data.banner_url || data.poster_path;
        if (rawPoster) {
          imageUrl = rawPoster.startsWith('http') ? rawPoster : `${baseUrl}${rawPoster}`;
          
          // 🛡️ WHATSAPP EXTENSION TRICK: Force crawlers to recognize Firebase Storage links as images
          if (imageUrl.includes('firebasestorage.googleapis.com') && !imageUrl.includes('.png') && !imageUrl.includes('.jpg')) {
            imageUrl += "&ext=.png";
          }

          if (imageUrl.toLowerCase().includes('.png')) imageType = 'image/png';
          else if (imageUrl.toLowerCase().includes('.webp')) imageType = 'image/webp';
        }
      }
    } catch (e) { console.error("SEO: DB Error", e); }
  }

  // 2. Assemble HTML (with Indestructible Fallback)
  try {
    let baseHtml = "";
    try {
      baseHtml = await fetchBaseHtml();
    } catch (e) {
      console.warn("SEO: Fetch failed, using fallback template");
      baseHtml = `<!DOCTYPE html><html><head><meta charset="UTF-8"></head><body><div id="root"></div></body></html>`;
    }

    // Strip stale tags
    let html = baseHtml
      .replace(/<title>.*?<\/title>/gi, '')
      .replace(/<meta[^>]*name=["']description["'][^>]*>/gi, '')
      .replace(/<meta[^>]*property=["']og:.*?["'][^>]*>/gi, '')
      .replace(/<meta[^>]*name=["']twitter:.*?["'][^>]*>/gi, '')
      .replace(/<meta[^>]*itemprop=["']image["'][^>]*>/gi, '')
      .replace(/<meta[^>]*name=["']image["'][^>]*>/gi, '');

    const dynamicTags = `
    <title>${title}</title>
    <meta name="description" content="${description}" />
    <meta property="og:site_name" content="Hubverse" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${description}" />
    <meta property="og:image" content="${imageUrl}" />
    <meta property="og:image:secure_url" content="${imageUrl}" />
    <meta property="og:image:type" content="${imageType}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:url" content="${url}" />
    <meta property="og:type" content="website" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${title}" />
    <meta name="twitter:description" content="${description}" />
    <meta name="twitter:image" content="${imageUrl}" />
    <meta itemprop="image" content="${imageUrl}" />
    <meta name="image" content="${imageUrl}" />
    `;

    if (html.includes('<head>')) {
      html = html.replace('<head>', `<head>${dynamicTags}`);
    } else {
      html = html.replace('<html>', `<html><head>${dynamicTags}</head>`);
    }

    if (isCrawler) res.set('Cache-Control', 'public, max-age=3600, s-maxage=86400');
    res.status(200).send(html);
  } catch (error) {
    console.error("SEO: Critical Failure", error);
    res.status(200).send(`<!DOCTYPE html><html><head><title>${title}</title><meta property="og:image" content="${imageUrl}"></head><body>Redirecting to Hubverse...<script>window.location.href="${url}";</script></body></html>`);
  }
});

module.exports = { shareEvent };
