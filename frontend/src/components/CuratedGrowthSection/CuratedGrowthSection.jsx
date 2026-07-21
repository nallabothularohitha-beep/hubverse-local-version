import { useRef } from "react";
import { motion } from "framer-motion";
import "./CuratedGrowthSection.css";
import CuratedGrowthCards from "../CuratedGrowthCards/CuratedGrowthCards";

const carouselVariants = {
  hidden: { opacity: 0, y: 140, scale: 0.95 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      duration: 1.2,
      ease: [0.16, 1, 0.3, 1],
    },
  },
};

export default function CuratedGrowthSection({ events }) {
  const carouselRef = useRef(null);

  const handleViewAllClick = () => {
    if (carouselRef.current) {
      carouselRef.current.scrollBy({
        left: 65,
        behavior: "smooth",
      });
    }
  };

  return (
    <motion.section
      className="curated-growth-section"
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      viewport={{ once: true }}
    >
      <div className="curated-growth-header">
        <div className="curated-growth-copy">
          <h2>Curated for your Growth</h2>
          <p>Events that align with your skills and career interests.</p>
        </div>

        <button
          type="button"
          className="curated-view-all-btn"
          onClick={handleViewAllClick}
        >
          <span className="curated-view-all-text">VIEW ALL</span>
          <span className="curated-view-all-arrow">➜</span>
        </button>
      </div>

      <motion.div
        className="curated-growth-carousel-window"
        variants={carouselVariants}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.2 }}
      >
        <CuratedGrowthCards carouselRef={carouselRef} events={events} />
      </motion.div>
    </motion.section>
  );
}
