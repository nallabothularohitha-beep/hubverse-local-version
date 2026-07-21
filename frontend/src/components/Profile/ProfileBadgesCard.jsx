import "./ProfileSidebarCards.css";

const ProfileBadgesCard = ({ userData }) => {
  const skills = userData?.skills || [];
  const badges = userData?.badges || [];

  return (
    <div className="card badges-card">
      <h2>Badges</h2>

      {skills.length > 0 ? (
        <div className="badge-skills">
          {skills.map((skill, index) => (
            <span key={index} className="skill-tag">
              {skill}
            </span>
          ))}
        </div>
      ) : (
        <div className="badge-skills">
          <p className="empty-state">No skills added yet.</p>
        </div>
      )}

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
        <p className="empty-state">No badges earned yet.</p>
      )}
    </div>
  );
};

export default ProfileBadgesCard;
