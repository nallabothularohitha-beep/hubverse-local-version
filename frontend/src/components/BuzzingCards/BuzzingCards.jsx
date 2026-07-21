import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { motion, useAnimationFrame, useInView } from "framer-motion";
import {
  getEventCategory,
  getEventImageUrl,
  getEventMotionId,
  getEventNavigationState,
  getEventTitle,
  getEventDateLabel,
} from "../../utils/eventMotion";
import "./BuzzingCards.css";

const defaultEvents = [];

export default function BuzzingCards({ carouselRef, events }) {
  const navigate = useNavigate();
  const displayEvents = events && events.length > 0 ? events : defaultEvents;
  const baseUrl = import.meta.env.VITE_API_URL || "";

  const localRef = useRef(null);
  const containerRef = carouselRef || localRef;
  const isInView = useInView(containerRef, { once: true, amount: 0.2 });
  const velocity = useRef(0);
  const isDragging = useRef(false);
  const startX = useRef(0);
  const startScrollLeft = useRef(0);

  // Gentle momentum glide — same feel as CuratedGrowthCards below it
  useAnimationFrame(() => {
    if (!containerRef.current) return;
    velocity.current *= 0.94;
    if (Math.abs(velocity.current) > 0.2) {
      containerRef.current.scrollLeft += velocity.current;
    }
  });

  // Small nudge on first scroll into view so the row visibly "wakes up"
  useEffect(() => {
    if (isInView && containerRef.current) {
      velocity.current = 28;
    }
  }, [isInView, containerRef]);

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
      className="buzzing-cards-scroll"
      ref={containerRef}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseLeave={stopDragging}
      onMouseUp={stopDragging}
    >
      <div className="buzzing-cards-track buzz-track">
        {displayEvents.map((event, index) => {
          const motionSource = event.type === "fest" ? "" : "buzz-card";
          const imageUrl = getEventImageUrl(event, baseUrl);
          const title = getEventTitle(event);
          const category = getEventCategory(event);
          const mediaLayoutId = getEventMotionId(event.id, motionSource, "media");
          const badgeLayoutId = getEventMotionId(event.id, motionSource, "badge");
          const titleLayoutId = getEventMotionId(event.id, motionSource, "title");
          const handleNavigate = () => {
            if (event.type === "fest") {
              navigate(`/fests/${event.id}`);
              return;
            }

            navigate(`/event/register?event=${event.id}`, {
              state: getEventNavigationState(event, baseUrl, motionSource),
            });
          };

          return (
            <motion.div
              className="buzz-card-wrapper"
              key={event.id || index}
              initial={{ opacity: 0, y: 60, rotate: -2 }}
              whileInView={{ opacity: 1, y: 0, rotate: 0 }}
              transition={{
                duration: 0.6,
                ease: [0.22, 1, 0.36, 1],
                delay: Math.min(index * 0.06, 0.3),
              }}
              viewport={{ once: true, amount: 0.2 }}
            >
              <motion.article
                className="buzz-card"
                role="button"
                tabIndex={0}
                onClick={handleNavigate}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    handleNavigate();
                  }
                }}
                whileTap={{ scale: 0.99 }}
              >
                <motion.div className="buzz-card-image-wrap" layoutId={mediaLayoutId}>
                  <img
                    src={imageUrl}
                    alt={title}
                    className="buzz-card-image"
                  />
                </motion.div>

                <div className="buzz-card-content">
                  <div className="buzz-card-meta">
                    <motion.span className="buzz-tag" layoutId={badgeLayoutId}>
                      {category}
                    </motion.span>
                    {event.registrationsCount > 5 && (
                      <span className="buzz-trending-badge"> TRENDING</span>
                    )}
                  </div>

                  <motion.div layoutId={titleLayoutId}>
                    <h3>{title}</h3>
                  </motion.div>

                  <div className="buzz-card-footer">
                    <span className="buzz-date">{getEventDateLabel(event)}</span>
                    <button
                      type="button"
                      className="buzz-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleNavigate();
                      }}
                    >
                      REGISTER
                    </button>
                  </div>
                </div>
              </motion.article>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
