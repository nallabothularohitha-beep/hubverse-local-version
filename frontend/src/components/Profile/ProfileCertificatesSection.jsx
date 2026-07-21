import "./ProfileMainContent.css";

const ProfileCertificatesSection = ({ certificates = [] }) => {
  return (
    <section className="featured-projects">
      <div className="section-header">
        <h2>Certificates</h2>
        <span className="subtitle">Achievements and certifications earned.</span>
      </div>

      {certificates.length === 0 ? (
        <div className="activity-panel">
          <div className="activity-row" style={{ justifyContent: "center", minHeight: 118 }}>
            <p style={{ color: "#b29b82", fontSize: 16, margin: 0 }}>
              No certificates added yet.
            </p>
          </div>
        </div>
      ) : (
        <div className="projects-grid">
          {certificates.map((cert) => (
            <div key={cert.id} className="project-card">
              {cert.image && (
                <img
                  src={cert.image}
                  alt={cert.title || "Certificate"}
                  onError={(e) => {
                    e.target.onerror = null;
                    e.target.style.display = "none";
                  }}
                />
              )}
              <div className="project-info">
                <h3>{cert.title || "Untitled Certificate"}</h3>
                <p>{cert.issuer || ""}</p>
                {cert.link && (
                  <a href={cert.link} target="_blank" rel="noopener noreferrer" style={{ display: "inline-block", marginTop: "10px", color: "#a17950", fontWeight: "600", textDecoration: "none" }}>
                    View Credential ➔
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};

export default ProfileCertificatesSection;
