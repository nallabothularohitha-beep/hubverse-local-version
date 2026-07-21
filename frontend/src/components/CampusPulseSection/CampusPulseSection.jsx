import { motion } from "framer-motion";
import "./CampusPulseSection.css";

export default function CampusPulseSection({ events }) {
  const baseUrl =
    import.meta.env.VITE_API_URL || "https://upload.hubverse.in";

  // 🔥 Combined image set (new + old)
  const curatedImages = [
    // New set
    "https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1600&q=80",
    "https://images.unsplash.com/photo-1506157786151-b8491531f063?auto=format&fit=crop&w=1600&q=80",
    "https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=1600&q=80",
    "https://images.unsplash.com/photo-1511578314322-379afb476865?auto=format&fit=crop&w=1600&q=80",
    "https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?auto=format&fit=crop&w=1600&q=80",

    // Previous set
    "https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?auto=format&fit=crop&w=1600&q=80",
    "https://images.unsplash.com/photo-1501386741578-eac5c94b800a?auto=format&fit=crop&w=1600&q=80",
  ];

  // 🔥 Safe display logic
  const displayImages =
    Array.isArray(events) && events.length > 0
      ? events.map((e, i) => {
          const url = e?.banner_url;

          // ❌ invalid values
          if (!url || url === "null" || url === "undefined") {
            return curatedImages[i % curatedImages.length];
          }

          // ✅ already full URL
          if (url.startsWith("http")) {
            return url;
          }

          // ✅ build correct path
          return `${baseUrl.replace(/\/$/, "")}/${url.replace(/^\//, "")}`;
        })
      : curatedImages;

  const infiniteImages = [...displayImages, ...displayImages];

  return (
    <motion.section
      className="campus-pulse-section"
      initial={{ opacity: 0, scale: 0.96 }}
      whileInView={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.5 }}
      viewport={{ once: true }}
    >
      <div className="campus-pulse-overlay" />
      <div className="campus-pulse-content">
        <motion.h2
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          viewport={{ once: true }}
        >
          The Pulse of <br className="pulse-br" /> Campus Celebrations
        </motion.h2>
        <motion.p
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0., delay: 0.12 }}
          viewport={{ once: true }}
        >
          Discover and manage Campus Fests
        </motion.p>
        <motion.div
          className="campus-pulse-carousel"
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, delay: 0.18 }}
          viewport={{ once: true }}
        >
          <div className="pulse-track">
            {infiniteImages.map((image, index) => (
              <motion.div
                className="campus-pulse-card"
                key={index}
                whileHover={{ scale: 1.04 }}
                transition={{ duration: 0.4 }}
              >
                <img src={image} alt="Campus fest" className="campus-pulse-card-image" />
              </motion.div>
            ))}
          </div>
        </motion.div>
      </div>
    </motion.section>
  );
}
