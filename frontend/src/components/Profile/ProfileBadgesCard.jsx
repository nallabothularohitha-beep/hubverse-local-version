import "./ProfileSidebarCards.css";
import myBadge1 from "../../assets/B1.svg";
import myBadge2 from "../../assets/B2.svg";
import myBadge3 from "../../assets/B3.svg";

const ProfileBadgesCard = ({ userData }) => {
  const role = (userData?.role || "").toLowerCase();
  const isAdmin = ["admin", "superadmin", "headadmin", "master", "host"].includes(role);

  const skills = (userData?.skills && userData.skills.length > 0)
    ? userData.skills
    : (isAdmin ? ["Event Operations", "Campus Moderation", "Registration Control", "Analytics"] : []);

  const defaultAdminBadges = [
    { name: "Verified Administrator", icon: myBadge1 },
    { name: "Campus Governance", icon: myBadge2 },
    { name: "Security & Operations Clearance", icon: myBadge3 }
  ];

  const badges = (userData?.badges && userData.badges.length > 0)
    ? userData.badges
    : (isAdmin ? defaultAdminBadges : []);

  return (
    <div className="card badges-card">
      <h2>{isAdmin ? "Credentials & Badges" : "Badges & Skills"}</h2>

      <div className="badges-group">
        <h3 className="badges-subheading">Skills</h3>
        {skills.length > 0 ? (
          <div className="badge-skills">
            {skills.map((skill, index) => (
              <span key={index} className="skill-tag">
                {skill}
              </span>
            ))}
          </div>
        ) : (
          <div className="badge-empty-box">
            <span>No skills added yet</span>
          </div>
        )}
      </div>

      <div className="badges-group">
        <h3 className="badges-subheading">Badges</h3>
        {badges.length > 0 ? (
          <div className="achievements-list">
            {badges.map((badge, index) => (
              <div key={index} className="achievement-item">
                <span className="achievement-icon">
                  <img src={badge.icon} alt={badge.name} />
                </span>
                <span className="achievement-name">{badge.name}</span>
              </div>
            ))}
          </div>
        ) : (
          <div className="badge-empty-box">
            <span>No badges earned yet</span>
          </div>
        )}
      </div>
    </div>
  );
};

export default ProfileBadgesCard;
