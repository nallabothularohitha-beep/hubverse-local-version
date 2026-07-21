import { Swiper, SwiperSlide } from "swiper/react";
import "swiper/css";
import "./ScheduleCarousel.css";
import ScheduleThumb from "./ScheduleThumb";

export default function ScheduleCarousel({ events }) {
  return (
    <div className="schedule-carousel-wrapper">
      <Swiper
        slidesPerView={"auto"}
        spaceBetween={22}
        speed={700}             
        freeMode={{
          enabled: true,
          momentum: true,
          momentumRatio: 1,
          momentumBounce: true,
          momentumBounceRatio: 1,
        }}
        grabCursor={true}
        className="schedule-swiper"
      >
        {events.map((event, index) => (
          <SwiperSlide
            key={event.id || index}
            className="schedule-swiper-slide"
          >
            <ScheduleThumb image={event.image} label={event.label} />
          </SwiperSlide>
        ))}
      </Swiper>
    </div>
  );
}