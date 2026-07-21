import "./ProfileMainContent.css";
import { useNavigate } from "react-router-dom";

const ProfileProjectsSection = ({ projects = [], onAddProject }) => {
  const navigate = useNavigate();

  return (
    <section className="featured-projects">
      <div className="section-header" style={{ display: 'flex', flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2>Featured Projects</h2>
          <span className="subtitle">Highlights from my recent work.</span>
        </div>
        {onAddProject && (
          <button 
            onClick={onAddProject}
            style={{
              padding: '8px 16px',
              borderRadius: '8px',
              background: '#6c3600',
              color: 'white',
              border: 'none',
              fontWeight: '600',
              cursor: 'pointer',
              fontSize: '14px'
            }}
          >
            + Add Project
          </button>
        )}
      </div>

      {projects.length === 0 ? (
        <div
          style={{
            background: "white",
            borderRadius: 24,
            padding: "40px",
            textAlign: "center",
            color: "#b29b82",
            fontSize: 16,
            border: "1px solid rgba(0,0,0,0.06)",
          }}
        >
          No projects to show yet.
        </div>
      ) : (
        <div className="projects-grid">
          {projects.map((project) => (
            <div
              key={project.id}
              className="project-card"
              onClick={() => project.link ? window.open(project.link, '_blank') : (project.id && navigate(`/projects/${project.id}`))}
              style={{ cursor: "pointer" }}
            >
              {project.image && (
                <img
                  src={project.image}
                  alt={project.title || "Project"}
                  onError={(e) => {
                    e.target.onerror = null;
                    e.target.style.display = "none";
                  }}
                />
              )}
              <div className="project-info">
                <h3>{project.title || "Untitled Project"}</h3>
                <p>{project.description || ""}</p>
                {project.github && (
                  <a href={project.github} target="_blank" rel="noopener noreferrer" style={{ display: 'block', marginTop: '8px', color: '#69381d', fontWeight: 'bold', textDecoration: 'none', fontSize: '14px' }} onClick={(e) => e.stopPropagation()}>
                    View on GitHub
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

export default ProfileProjectsSection;
