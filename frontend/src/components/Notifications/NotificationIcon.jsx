import ellipse14 from "../../assets/Ellipse 14.svg";
import checkIcon from "../../assets/mdi_tick-circle-outline.svg";
import reminderBgCircle from "../../assets/reminder-bg-circle.svg";
import reminderIcon from "../../assets/reminder symbol.svg";
import connectionBgCircle from "../../assets/connection-bg-circle.svg";
import messageBgCircle from "../../assets/message-bg-circle.svg";
import messageIcon from "../../assets/iconoir_message.svg";
import infoIcon from "../../assets/material-symbols_info-outline-rounded.svg";

const getIconColor = (type) => {
  switch (type) {
    case "success": return "#D1FAE5";
    case "reminder": return "#FEE2E2";
    case "message": return "#E0F2FE";
    default: return "#F3F4F6";
  }
};

const getIconSymbol = (type) => {
  switch (type) {
    case "success": return "✓";
    case "reminder": return "⏰";
    case "message": return "💬";
    default: return "i";
  }
};

const NotificationIcon = ({ type }) => {
  if (type === "success") {
    return (
      <div className="notif-type-icon-success">
        <img src={ellipse14} alt="" className="notif-bg-circle" />
        <img src={checkIcon} alt="" className="notif-tick-icon" />
      </div>
    );
  }
  if (type === "reminder") {
    return (
      <div className="notif-type-icon-reminder">
        <img src={reminderBgCircle} alt="" className="notif-bg-circle" />
        <img src={reminderIcon} alt="" className="notif-clock-icon" />
      </div>
    );
  }
  if (type === "message") {
    return (
      <div className="notif-type-icon-message">
        <img src={messageBgCircle} alt="" className="notif-bg-circle" />
        <img src={messageIcon} alt="" className="notif-message-icon" />
      </div>
    );
  }
  if (type === "info") {
    return (
      <div className="notif-type-icon-info">
        <img src={connectionBgCircle} alt="" className="notif-bg-circle" />
        <img src={infoIcon} alt="" className="notif-info-icon-svg" />
      </div>
    );
  }
  return (
    <div 
      className="notif-type-icon" 
      style={{ backgroundColor: getIconColor(type) }}
    >
      {getIconSymbol(type)}
    </div>
  );
};

export default NotificationIcon;
