import "./ProfileMainContent.css";
import symbolBg from "../../assets/proifle symbol background.svg";

const ProfileActivitySection = ({ activities = [], title = "Recent Activity", emptyMessage = "No recent activity yet." }) => {
  return (
    <section className="recent-activity">
      <h2>{title}</h2>

      <div className="activity-panel">
        {activities.length === 0 ? (
          <div className="activity-row" style={{ justifyContent: "center", minHeight: 80 }}>
            <p style={{ color: "#b29b82", fontSize: 16, margin: 0 }}>
              {emptyMessage}
            </p>
          </div>
        ) : (
          activities.map((activity, index) => (
            <div
              key={activity.id ?? index}
              className={`activity-row ${
                index !== activities.length - 1 ? "activity-row--with-border" : ""
              }`}
              onClick={() => activity.text && alert(activity.text)}
              style={{ cursor: "pointer" }}
            >
              <div
                className={activity.image ? "activity-icon activity-icon--image" : "activity-icon"}
                style={
                  activity.image
                    ? { backgroundImage: "none" }
                    : { backgroundImage: `url(${symbolBg})` }
                }
              >
                {activity.image ? (
                  <img
                    src={activity.image}
                    alt={activity.text || "Event"}
                    className="activity-banner-img"
                    onError={(e) => {
                      e.target.style.display = 'none';
                      e.target.parentElement.style.backgroundImage = `url(${symbolBg})`;
                      e.target.parentElement.classList.remove('activity-icon--image');
                    }}
                  />
                ) : activity.icon ? (
                  <img src={activity.icon} alt="" />
                ) : null}
              </div>

              <div className="activity-details">
                <p className="activity-text">{activity.text}</p>
                {activity.time && (
                  <span className="activity-time">{activity.time}</span>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  );
};

export default ProfileActivitySection;
