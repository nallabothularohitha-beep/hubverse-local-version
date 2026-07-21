import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import "./AltEmailModal.css";

const AddProjectModal = ({ isOpen, onClose, onSave }) => {
  const [form, setForm] = useState({
    title: "",
    description: "",
    link: "",
    github: "",
    image: "",
  });
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSave = async () => {
    if (!form.title.trim() || !form.description.trim()) {
      alert("Please provide at least a Title and Description for your project.");
      return;
    }
    
    setLoading(true);
    try {
      const newProject = {
        id: `proj_${Date.now()}`,
        ...form
      };
      await onSave(newProject);
      setForm({ title: "", description: "", link: "", github: "", image: "" });
      onClose();
    } catch (err) {
      console.error(err);
      alert("Failed to save project.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      <div className="alt-email-modal-overlay">
        <motion.div
          className="alt-email-modal"
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.9 }}
          style={{ width: '500px', maxWidth: '90%' }}
        >
          <div className="modal-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
            <h2 style={{ margin: 0, color: '#6c3600', fontFamily: 'Orbitron, sans-serif' }}>Add New Project</h2>
            <button onClick={onClose} disabled={loading} style={{ background: 'transparent', border: 'none', cursor: 'pointer', padding: '4px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#6c3600" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"></line>
                <line x1="6" y1="6" x2="18" y2="18"></line>
              </svg>
            </button>
          </div>

          <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div className="edit-field">
              <label style={{ fontSize: '14px', fontWeight: 'bold', color: '#69381d', marginBottom: '8px', display: 'block' }}>Project Title *</label>
              <input 
                type="text" 
                name="title" 
                value={form.title} 
                onChange={handleChange} 
                placeholder="e.g. Next.js E-Commerce Platform" 
                style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid #e0e0e0', outline: 'none' }}
              />
            </div>

            <div className="edit-field">
              <label style={{ fontSize: '14px', fontWeight: 'bold', color: '#69381d', marginBottom: '8px', display: 'block' }}>Description *</label>
              <textarea 
                name="description" 
                value={form.description} 
                onChange={handleChange} 
                rows={4} 
                placeholder="Briefly describe what you built..."
                style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid #e0e0e0', outline: 'none', resize: 'vertical' }}
              />
            </div>

            <div className="edit-field">
              <label style={{ fontSize: '14px', fontWeight: 'bold', color: '#69381d', marginBottom: '8px', display: 'block' }}>Thumbnail Image URL</label>
              <input 
                type="text" 
                name="image" 
                value={form.image} 
                onChange={handleChange} 
                placeholder="https://..." 
                style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid #e0e0e0', outline: 'none' }}
              />
            </div>

            <div className="edit-row" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
              <div className="edit-field">
                <label style={{ fontSize: '14px', fontWeight: 'bold', color: '#69381d', marginBottom: '8px', display: 'block' }}>Live Demo Link</label>
                <input 
                  type="text" 
                  name="link" 
                  value={form.link} 
                  onChange={handleChange} 
                  placeholder="https://..." 
                  style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid #e0e0e0', outline: 'none' }}
                />
              </div>
              <div className="edit-field">
                <label style={{ fontSize: '14px', fontWeight: 'bold', color: '#69381d', marginBottom: '8px', display: 'block' }}>GitHub Repository</label>
                <input 
                  type="text" 
                  name="github" 
                  value={form.github} 
                  onChange={handleChange} 
                  placeholder="https://github.com/..." 
                  style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid #e0e0e0', outline: 'none' }}
                />
              </div>
            </div>
          </div>

          <div className="modal-footer" style={{ marginTop: '32px', display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
            <button 
              onClick={onClose} 
              disabled={loading}
              style={{ padding: '10px 20px', borderRadius: '8px', border: '1px solid #e0e0e0', background: 'transparent', cursor: 'pointer', fontWeight: 'bold', color: '#69381d' }}
            >
              Cancel
            </button>
            <button 
              onClick={handleSave} 
              disabled={loading}
              style={{ padding: '10px 20px', borderRadius: '8px', border: 'none', background: '#6c3600', color: 'white', cursor: 'pointer', fontWeight: 'bold' }}
            >
              {loading ? "Saving..." : "Save Project"}
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

export default AddProjectModal;
