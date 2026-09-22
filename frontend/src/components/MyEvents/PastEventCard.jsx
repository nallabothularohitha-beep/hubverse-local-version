import React from "react";
import { generateCertificate } from "../../components/certificate/generateCertificate";

function PastEventCard({ event }) {
  const userName = JSON.parse(localStorage.getItem("user") || "{}").name || "User";

  const downloadCertificate = () => {
    generateCertificate(
      userName,
      event.name,
      new Date(event.date).toLocaleDateString("en-US", {
        month: "short", day: "numeric", year: "numeric"
      })
    );
  };

  const formattedDate = event.date ? new Date(event.date).toLocaleDateString("en-US", {
    month: "short", day: "numeric", year: "numeric"
  }) : "Date TBD";

  const formattedTime = event.date ? new Date(event.date).toLocaleTimeString("en-US", {
    hour: "2-digit", minute: "2-digit"
  }) : "";

  return (
    <div className="past-event-card">
      <div className="past-event-info">
        <h3 className="past-event-name">
          {event.name}
        </h3>
        <div className="past-event-meta">
          <span>{formattedDate}</span>
          {formattedTime && <span>{formattedTime}</span>}
          <span>{event.venue || event.location || (event.isOnline ? "Online" : "Venue TBD")}</span>
        </div>
      </div>

      <button
        className="btn-download-cert"
        onClick={downloadCertificate}
      >
        Download Certificate
      </button>
    </div>
  );
}

export default PastEventCard;