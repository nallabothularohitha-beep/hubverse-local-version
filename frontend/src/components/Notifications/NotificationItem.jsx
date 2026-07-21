import { useState } from "react";
import NotificationIcon from "./NotificationIcon";
import SmartTime from "./SmartTime";

const NotificationItem = ({ notif, onMarkRead }) => {

  const [removed, setRemoved] = useState(false);

  const handleMarkRead = (e) => {
    e?.stopPropagation();
    if (notif.unread && onMarkRead) {
      onMarkRead(notif.id);
    }
  };

  return (
    <div
      className={`notification-card ${notif.unread ? "unread-bg" : ""}`}
      onClick={handleMarkRead}
      style={{ cursor: notif.unread ? 'pointer' : 'default' }}
    >

      <NotificationIcon type={notif.type} />

      <div className="notif-info">

        <div className="notif-top-row">

          <h3 className="notif-title">
            {notif.title}
          </h3>

          <SmartTime timestamp={notif.time} />

        </div>

        <p className="notif-desc">
          {notif.description}
        </p>

        {notif.unread && (
          <button
            className="mark-read-link"
            onClick={handleMarkRead}
          >
            Mark as read
          </button>
        )}

      </div>

    </div>
  );
};

export default NotificationItem;
