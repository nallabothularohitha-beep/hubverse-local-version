import { useRef } from "react";
import { motion } from "framer-motion";
import "./BuzzingSection.css";
import BuzzingCards from "../BuzzingCards/BuzzingCards";

const headerItemVariants = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0, transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] } },
};

export default function BuzzingSection({ events }) {
  const carouselRef = useRef(null);

  const handleViewAllClick = () => {
    if (carouselRef.current) {
      carouselRef.current.scrollBy({
        left: 205,
        behavior: "smooth",
      });
    }
  };

  return (
    <motion.section
      className="buzzing-section"
      initial={{ opacity: 0, y: 80 }}
      whileInView={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      viewport={{ once: true }}
    >
      <motion.div
        className="buzzing-header"
        initial="hidden"
        whileInView="show"
        transition={{ staggerChildren: 0.12 }}
        viewport={{ once: true }}
      >
        <motion.div className="buzzing-copy" variants={headerItemVariants}>
          <h2>What’s Buzzing</h2>
          <p>Check out events everyone’s showing interest in.</p>
        </motion.div>

        <motion.button
          type="button"
          className="view-all-btn"
          onClick={handleViewAllClick}
          variants={headerItemVariants}
        >
          <span className="view-all-text">VIEW ALL</span>
          <span className="view-all-arrow">➜</span>
        </motion.button>
      </motion.div>

      <motion.div className="buzzing-carousel-window">
        <BuzzingCards carouselRef={carouselRef} events={events} />
      </motion.div>
    </motion.section>
  );
}
