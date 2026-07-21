import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Swiper, SwiperSlide } from "swiper/react"
import { Autoplay } from "swiper/modules"
import {
  getEventCategory,
  getEventImageUrl,
  getEventMotionId,
  getEventNavigationState,
  getEventTitle,
} from "../../utils/eventMotion";
import { EASE } from "../../utils/motion";

import "swiper/css"
import "./HeroCarousel.css"

export default function HeroCarousel({ events }) {
  const navigate = useNavigate();
  const displayEvents = events && events.length > 0 ? events : [];
  const baseUrl = import.meta.env.VITE_API_URL || "";

  return (
    <Swiper
      modules={[Autoplay]}
      loop={displayEvents.length > 3} // Only loop if we have enough slides for the auto-view
      grabCursor={true}
      speed={900}
      autoplay={displayEvents.length > 1 ? {
        delay: 4200,
        disableOnInteraction: false,
        pauseOnMouseEnter: true,
      } : false}
      breakpoints={{
        // mobile
        0: {
          slidesPerView: "auto",
          spaceBetween: 8,
          centeredSlides: false,
        },
        // desktop
        769: {
          slidesPerView: 1,
          spaceBetween: 0,
          centeredSlides: true,
        }
      }}
      className="hero-swiper"
    >
      {displayEvents.map((event, index) => {
        const motionSource = "home-hero";
        const imageUrl = getEventImageUrl(event, baseUrl);
        const title = getEventTitle(event);
        const category = getEventCategory(event);
        const mediaLayoutId = getEventMotionId(event.id, motionSource, "media");
        const badgeLayoutId = getEventMotionId(event.id, motionSource, "badge");
        const titleLayoutId = getEventMotionId(event.id, motionSource, "title");
        const handleNavigate = () =>
          navigate(`/event/register?event=${event.id}&title=${encodeURIComponent(title)}`, {
            state: getEventNavigationState(event, baseUrl, motionSource),
          });

        return (
          <SwiperSlide key={index}>
            <div className="hero hero-slide">
              <motion.div
                className="hero-media"
                layoutId={mediaLayoutId}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.6 }}
              >
                <img
                  src={imageUrl}
                  alt={title}
                  className="hero-img"
                  loading={index === 0 ? "eager" : "lazy"}
                  fetchPriority={index === 0 ? "high" : "auto"}
                  decoding={index === 0 ? "sync" : "async"}
                />
              </motion.div>
              <div className="hero-overlay" />

              <motion.div
                className="hero-content"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.6 }}
              >
                <motion.span className="hero-badge" layoutId={badgeLayoutId}>
                  {category}
                </motion.span>

                <motion.div layoutId={titleLayoutId}>
                  <motion.h1
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.6, ease: EASE }}
                  >
                    {title}
                  </motion.h1>
                </motion.div>

                <p>{event.description?.substring(0, 100)}{event.description?.length > 100 ? '...' : ''}</p>

                <motion.button
                  className="hero-btn"
                  whileHover={{ x: 6 }}
                  whileTap={{ scale: 0.96 }}
                  onClick={handleNavigate}
                >
                  REGISTER NOW →
                </motion.button>
              </motion.div>
            </div>
          </SwiperSlide>
        );
      })}
    </Swiper>
  );
}
