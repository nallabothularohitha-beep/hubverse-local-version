import { useEffect, useRef, useState } from "react";
import {
  motion,
  useAnimationFrame,
  useInView,
} from "framer-motion";
import { getEventImageUrl } from "../../utils/eventMotion";
import "./CuratedGrowthCards.css";

const defaultGrowthEvents = [];

function GrowthCard({ event, index, isActive, baseUrl, setCardRef }) {
  const cardRef = useRef(null);
  const isInView = useInView(cardRef, { once: true, amount: 0.35 });

  const imageSrc = getEventImageUrl(event, baseUrl);

  return (
    <motion.article
      className={`curated-growth-card ${isActive ? "active" : ""}`}
      ref={(el) => {
        cardRef.current = el;
        setCardRef(el);
      }}
      style={{
        z: index * 10,
      }}
      initial={{ opacity: 0, scale: 0.96 }}
      animate={
        isInView
          ? { opacity: 1, scale: 1 }
          : { opacity: 0, scale: 0.96 }
      }
      transition={{
        duration: 1,
        ease: [0.16, 1, 0.3, 1],
        delay: index * 0.1,
      }}
      whileHover={{
        y: -6,
        scale: 1.03,
      }}
      whileTap={{ scale: 0.96 }}
    >
      <img
        src={imageSrc}
        alt={event.title || event.name || "Growth event"}
        className="curated-growth-card-image"
      />

      <div className="curated-growth-overlay" />

      <div className="curated-growth-label">
        REGISTER
      </div>

      <div className="curated-growth-info">
        {event.category && (
          <span className="curated-growth-category">{event.category}</span>
        )}
        <h3 className="curated-growth-title">
          {event.title || event.name || "Untitled Event"}
        </h3>
        {event.start_time && (
          <p className="curated-growth-date">
            {new Date(event.start_time).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
          </p>
        )}
      </div>
    </motion.article>
  );
}

export default function CuratedGrowthCards({ carouselRef, events }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const cardRefs = useRef([]);
  const localRef = useRef(null);
  const containerRef = carouselRef || localRef;
  const displayEvents = events && events.length > 0 ? events : defaultGrowthEvents;
  const baseUrl = import.meta.env.VITE_API_URL || "";
  const isInView = useInView(containerRef, { once: true, amount: 0.2 });
  const velocity = useRef(0);
  const isDragging = useRef(false);
  const startX = useRef(0);
  const startScrollLeft = useRef(0);

  useAnimationFrame(() => {
    if (!containerRef.current) return;

    velocity.current *= 0.94;

    if (Math.abs(velocity.current) > 0.2) {
      containerRef.current.scrollLeft += velocity.current;
    }
  });

  useEffect(() => {
    if (isInView && containerRef.current) {
      velocity.current = 35;
    }
  }, [isInView, containerRef]);

  useEffect(() => {
    const root = containerRef.current;
    if (!root || cardRefs.current.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];

        if (!visible) return;

        const index = cardRefs.current.indexOf(visible.target);
        if (index !== -1) {
          setActiveIndex(index);
        }
      },
      {
        root,
        threshold: 0.6,
      }
    );

    cardRefs.current.forEach((el) => {
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [containerRef, displayEvents]);

  const handleMouseDown = (event) => {
    if (!containerRef.current) return;

    isDragging.current = true;
    startX.current = event.pageX;
    startScrollLeft.current = containerRef.current.scrollLeft;
    containerRef.current.classList.add("is-dragging");
  };

  const handleMouseMove = (event) => {
    if (!isDragging.current || !containerRef.current) return;

    event.preventDefault();
    const walk = event.pageX - startX.current;
    containerRef.current.scrollLeft = startScrollLeft.current - walk;
    velocity.current = -walk * 0.45;
  };

  const stopDragging = () => {
    if (!containerRef.current) return;

    isDragging.current = false;
    containerRef.current.classList.remove("is-dragging");
  };

  return (
    <div
      className="curated-growth-scroll"
      ref={containerRef}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseLeave={stopDragging}
      onMouseUp={stopDragging}
    >
      <div className="curated-growth-track">
        {displayEvents.map((event, index) => (
          <GrowthCard
            key={event.id || index}
            event={event}
            index={index}
            isActive={index === activeIndex}
            baseUrl={baseUrl}
            setCardRef={(el) => {
              cardRefs.current[index] = el;
            }}
          />
        ))}
      </div>
    </div>
  );
}
