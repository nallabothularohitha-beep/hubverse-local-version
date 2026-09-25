const DEFAULT_EVENT_IMAGE =
  "https://images.unsplash.com/photo-1503428593586-e225b39bddfe";

export function getEventTitle(event = {}) {
  return event.title || event.titleMain || event.name || "Untitled Event";
}

export function getEventCategory(event = {}) {
  return event.category || event.tag || "General";
}

export function getEventVenue(event = {}) {
  if (event?.isOnline || event?.eventMode === "online" || event?.location === "online" || event?.venue === "online") {
    return "Online Event";
  }
  return event?.venue || event?.location || event?.event_location || event?.eventVenue || "Venue TBD";
}

export function getEventImageUrl(event = {}, baseUrl = "") {
  let rawImage =
    event.posterUrl ||
    event.imageUrl ||
    event.banner_url ||
    event.poster_path ||
    event.image ||
    event.poster ||
    event.event_poster ||
    "";

  if (!rawImage || rawImage === "undefined" || rawImage === "null" || rawImage.includes("placehold.co") || rawImage.includes("data:image/svg+xml")) {
    return DEFAULT_EVENT_IMAGE;
  }

  if (rawImage?.startsWith("http") || rawImage?.startsWith("data:")) return rawImage;

  try {
    const url = new URL(rawImage, baseUrl || window.location.origin);
    return url.href;
  } catch (e) {
    return DEFAULT_EVENT_IMAGE;
  }
}

export function getEventDateLabel(event = {}, locale = "en-US") {
  const rawDate =
    event.start_time || event.start_date || event.date || event.dateLabel;

  if (!rawDate) return "Date TBD";

  const parsedDate = new Date(rawDate);
  if (Number.isNaN(parsedDate.getTime())) {
    return typeof rawDate === "string" ? rawDate : "Date TBD";
  }

  return parsedDate.toLocaleDateString(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function getEventMotionId(eventId, source, part) {
  if (!eventId || !source || !part) return undefined;
  return `${source}-event-${part}-${eventId}`;
}

export function getEventNavigationState(event, baseUrl = "", source = "") {
  return {
    eventPreview: {
      id: event.id,
      title: getEventTitle(event),
      category: getEventCategory(event),
      venue: getEventVenue(event),
      imageUrl: getEventImageUrl(event, baseUrl),
      dateLabel: getEventDateLabel(event),
      description: event.description || "",
    },
    motionSource: source,
  };
}
