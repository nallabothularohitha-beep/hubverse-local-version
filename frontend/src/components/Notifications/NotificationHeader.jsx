import bellIcon from "../../assets/solar_bell-bold.svg";

const NotificationHeader = ({ onMarkAllRead, unreadCount }) => {
  return (
    <>
      <div className="notifications-header-row">
        <div className="notifications-title-area">
          <div className="bell-icon-container">
            <img src={bellIcon} alt="Notifications" className="header-bell-icon" />
          </div>
          <h1>
            Notifications
          
          </h1>
        </div>
        <button className="mark-all-read" onClick={onMarkAllRead}>Mark all as read</button>
      </div>
      <p className="notifications-subtext">Stay updated with your events and community interactions.</p>
    </>
  );
};

export default NotificationHeader;
