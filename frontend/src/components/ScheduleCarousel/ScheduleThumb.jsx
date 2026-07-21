// Small dedicated thumbnail card for the "Your Schedule" strip on Home.
//
// WHY THIS EXISTS:
// ScheduleCarousel.jsx was rendering the "My Events" EventCard component
// with <EventCard image={event.image} label={event.label} /> — but that
// EventCard expects a full `event` object (event.name, event.date,
// event.location, etc.) and does `if (!event) return null;` as its very
// first line. Since only `image`/`label` were passed, `event` was always
// undefined, so every single schedule card silently rendered nothing.
//
// This component matches what ScheduleCarousel.css already expects to
// style (.event-card / .event-overlay / .event-footer), reusing those
// exact classnames from EventCard.css since they're already themed
// correctly (background image, gradient overlay, glass pill label).

import "../EventCard/EventCard.css";

export default function ScheduleThumb({ image, label }) {
  return (
    <div
      className="event-card"
      style={{ backgroundImage: `url(${image})` }}
      role="img"
      aria-label={label || "Scheduled event"}
    >
      <div className="event-overlay" />
      {label && <div className="event-footer">{label}</div>}
    </div>
  );
}
