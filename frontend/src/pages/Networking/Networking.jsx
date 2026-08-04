import { useState, useEffect, useCallback, useRef } from "react";
import { useThrottle } from "../../hooks/usePerformance";
import NetworkingFilterBar from "../../components/Networking/NetworkingFilterBar";
import SpeakerCard from "../../components/Networking/SpeakerCard.jsx";
import OtherMemberCard from "../../components/Networking/OtherMemberCard.jsx";
import RequestCard from "../../components/Networking/RequestCard.jsx";
import { SpeakerCardSkeleton, MemberCardSkeleton } from "../../components/Skeletons/HighFidelitySkeletons";
import api from "../../services/api";
import DataCipher from "../../utils/DataCipher";
import IdentityService from "../../services/IdentityService";
import { motion, AnimatePresence } from "framer-motion";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

import {  useNetworkingScrollFX } from '../../utils/useNetworkingScrollFX';// ← IMPORT HOOK
import "./Networking.css";

gsap.registerPlugin(ScrollTrigger);

function Networking() {
  const [activeTab, setActiveTab] = useState("explore"); // explore, connections, requests
  const [activeFilter, setActiveFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [networkUsers, setNetworkUsers] = useState([]);
  const [myConnections, setMyConnections] = useState([]);
  const [requests, setRequests] = useState({ incoming: [], outgoing: [] });
  const [loading, setLoading] = useState(true);
  const [lastVisible, setLastVisible] = useState(null);
  const [hasMore, setHasMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(null);

  const baseUrl = import.meta.env.VITE_API_URL || "";
  
  const containerRef = useRef(null);
  const prevCountRef = useRef(0);

  const [debouncedSearch, setDebouncedSearch] = useState("");

  const scrollReady = !loading && networkUsers.length > 0;
  useNetworkingScrollFX(containerRef, scrollReady, activeTab);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
    }, 400);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const calculateMatchScore = (me, other) => {
    let score = 0;
    if (other?.email && other.email.includes("@")) score += 50;
    if (other?.last_platform === "Web") score += 30;
    if (me?.branch === other?.branch) score += 30;
    if (me?.year === other?.year) score += 20;
    
    const commonSkills = (me?.skills || []).filter(s =>
      (other?.skills || []).includes(s)
    );
    score += commonSkills.length * 15;
    return score;
  };

  const fetchExplore = useCallback(async () => {
    if (activeTab !== 'explore') return;
    setLoading(true);
    try {
      const data = await api.get('/users');
      const usersList = Array.isArray(data) ? data : [];
      let filtered = usersList;

      if (debouncedSearch) {
        const lower = debouncedSearch.toLowerCase();
        filtered = filtered.filter(u =>
          u.name?.toLowerCase().includes(lower) ||
          u.email?.toLowerCase().includes(lower) ||
          u.college?.toLowerCase().includes(lower) ||
          u.branch?.toLowerCase().includes(lower)
        );
      }

      setNetworkUsers(filtered);
    } catch (err) {
      console.error("Fetch explore users error:", err);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [activeTab, debouncedSearch]);

  // 🛰️ SOCIAL STATUS MAPPER
  const getConnectionStatus = useCallback((targetUserId) => {
    if (myConnections.some(c => c.id === targetUserId)) return 'connected';
    if (requests.outgoing.some(u => u.id === targetUserId)) return 'pending';
    if (requests.incoming.some(u => u.id === targetUserId)) return 'incoming';
    return null;
  }, [myConnections, requests.incoming, requests.outgoing]);

  useEffect(() => {
    fetchExplore();
  }, [activeTab, activeFilter, debouncedSearch]);

  // Scroll to first newly loaded card after load-more appends
  useEffect(() => {
    const prev = prevCountRef.current;
    if (prev === 0 || !networkUsers.length) return; // skip initial load
    // Query all rendered cards and scroll to the one at prev index
    const timer = setTimeout(() => {
      const allCards = containerRef.current?.querySelectorAll(
        '.other-member-card, .speaker-card, .network-user-card'
      );
      if (allCards && allCards[prev]) {
        allCards[prev].scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      prevCountRef.current = 0; // reset
    }, 150);
    return () => clearTimeout(timer);
  }, [networkUsers.length]);

  // FETCH CONNECTIONS FROM SQLITE BACKEND
  const fetchConnections = useCallback(async () => {
    try {
      const storedUser = localStorage.getItem('user');
      const currentUser = storedUser ? JSON.parse(storedUser) : null;
      const myUid = currentUser?.uid || currentUser?.id;

      const data = await api.get('/connections/my');
      const list = Array.isArray(data) ? data : [];

      const accepted = list.filter(c => c.status === 'accepted').map(c => ({
        id: c.sender_id === myUid ? c.receiver_id : c.sender_id,
        name: c.sender_id === myUid ? c.receiver_name : c.sender_name,
        email: c.sender_id === myUid ? c.receiver_email : c.sender_email,
        college: c.sender_id === myUid ? c.receiver_college : c.sender_college,
        avatar: c.sender_id === myUid ? c.receiver_avatar : c.sender_avatar
      }));

      const incoming = list.filter(c => c.status === 'pending' && c.receiver_id === myUid).map(c => ({
        id: c.sender_id,
        conn_id: c.id,
        name: c.sender_name,
        email: c.sender_email,
        college: c.sender_college,
        avatar: c.sender_avatar
      }));

      const outgoing = list.filter(c => c.status === 'pending' && c.sender_id === myUid).map(c => ({
        id: c.receiver_id,
        conn_id: c.id,
        name: c.receiver_name,
        email: c.receiver_email,
        college: c.receiver_college,
        avatar: c.receiver_avatar
      }));

      setMyConnections(accepted);
      setRequests({ incoming, outgoing });
    } catch (err) {
      console.warn("Connections fetch warning:", err.message);
    }
  }, []);

  useEffect(() => {
    fetchConnections();
  }, [fetchConnections]);

  const handleConnect = useThrottle(async (receiverId) => {
    try {
      await api.post('/connections/connect', { receiver_id: receiverId });
      fetchConnections();
    } catch (err) {
      console.error("Connect error:", err);
    }
  }, 1000);

  const handleRespond = useThrottle(async (connectionId, action) => {
    try {
      await api.put(`/connections/${connectionId}`, { status: action });
      fetchConnections();
    } catch (err) {
      console.error("Respond connection error:", err);
    }
  }, 1000);

  // 🧠 AI PRIORITY SORTING FOR REQUESTS
  const getPriorityScore = (user) => {
    let score = 0;
    const me = JSON.parse(localStorage.getItem("user"));
    if (user.branch === me?.branch) score += 40;
    if (user.role === "student") score += 10;
    score += Math.random() * 10;
    return score;
  };

  /* ── NOTE: The old inline GSAP useEffect block has been removed and
     replaced by the useNetworkingScrollFX hook above. This eliminates:
     • Double-animation on .network-user-card (CSS + GSAP fighting)
     • Horizontal grid slide causing horizontal scrollbar
     • Missing clearProps causing hover transform conflicts         ── */

  return (
    <div ref={containerRef} className="networking-page-container">
      <div className="networking-content">
        <header className="networking-header">
          <h1>Community Network</h1>
          <p className="networking-subtitle">
            Connect with fellow students, event coordinators, and alumni to<br />
            build your professional network.
          </p>
        </header>

        <NetworkingFilterBar 
          activeFilter={activeFilter} 
          setActiveFilter={setActiveFilter}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
        />

        <div className="networking-tabs" style={{ position: 'relative', marginBottom: '32px' }}>
          <button className={`tab-btn ${activeTab === 'explore' ? 'active' : ''}`} onClick={() => setActiveTab('explore')}>
            Explore
            {activeTab === 'explore' && <motion.div layoutId="activeTab" className="active-tab-indicator" />}
          </button>
          <button className={`tab-btn ${activeTab === 'connections' ? 'active' : ''}`} onClick={() => setActiveTab('connections')}>
            Connections
            {activeTab === 'connections' && <motion.div layoutId="activeTab" className="active-tab-indicator" />}
          </button>
          <button className={`tab-btn ${activeTab === 'requests' ? 'active' : ''}`} onClick={() => setActiveTab('requests')}>
            Requests {requests.incoming.length > 0 && <span className="req-count">{requests.incoming.length}</span>}
            {activeTab === 'requests' && <motion.div layoutId="activeTab" className="active-tab-indicator" />}
          </button>
        </div>

        {error ? (
          <div className="error-state-message">
            <div className="error-icon">⚠️</div>
            <h3>Cloud Connection Issue</h3>
            <p>{error}</p>
            <button className="btn-retry" onClick={() => window.location.reload()}>
              Retry Connection
            </button>
          </div>
        ) : loading ? (
          <div className="networking-grid">
            <SpeakerCardSkeleton />
            <SpeakerCardSkeleton />
            {[1, 2, 3, 4, 5, 6].map(i => (
              <MemberCardSkeleton key={i} />
            ))}
          </div>
        ) : activeTab === 'explore' ? (
          <>
            {activeFilter === "all" ? (
              [
                { id: 'speaker', label: 'Speaker' },
                { id: 'student', label: 'Student' },
                { id: 'coordinator', label: 'Coordinator' },
                { id: 'alumni', label: 'Alumni' },
                { id: 'faculty', label: 'Faculty' }
              ].map(category => {
                const categoryUsers = networkUsers.filter(u => {
                  const r = u.role?.toLowerCase();
                  if (category.id === 'student') return r === 'user' || r === 'student';
                  return r === category.id;
                });
                if (categoryUsers.length === 0) return null;
                return (
                  <div key={category.id} className="networking-category-section reveal-section" style={{ marginBottom: '40px' }}>
                    <h2 className="section-title">{category.label}</h2>
                    <div className="discovery-grid">
                      {categoryUsers.map((user, index) => {
                        const isSpeaker = user.role?.toUpperCase() === 'SPEAKER';
                        return isSpeaker ? (
                          <SpeakerCard key={user.id} user={user} style={{ "--i": index }} connectionStatus={getConnectionStatus(user.id)} onConnect={() => handleConnect(user.id)} />
                        ) : (
                          <OtherMemberCard key={user.id} user={user} style={{ "--i": index }} connectionStatus={getConnectionStatus(user.id)} onConnect={() => handleConnect(user.id)} />
                        );
                      })}
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="networking-category-section reveal-section">
                <h2 className="section-title">{activeFilter.charAt(0).toUpperCase() + activeFilter.slice(1)}</h2>
                <div className="networking-grid">
                  {networkUsers.length > 0 ? (
                    networkUsers.map((user, index) => (
                        user.type === 'speaker' 
                          ? <SpeakerCard key={user.id} user={user} connectionStatus={getConnectionStatus(user.id)} style={{"--i": index}} onConnect={() => handleConnect(user.id)} />
                          : <OtherMemberCard key={user.id} user={user} connectionStatus={getConnectionStatus(user.id)} style={{"--i": index}} onConnect={() => handleConnect(user.id)} />
                    ))
                  ) : (
                    <div className="no-results">No users found matching your criteria.</div>
                  )}
                </div>
              </div>
            )}

            {hasMore && networkUsers.length > 0 && (
              <div className="load-more-container">
                {loadingMore ? (
                  <div className="networking-grid" style={{ marginTop: '20px' }}>
                    <MemberCardSkeleton />
                    <MemberCardSkeleton />
                  </div>
                ) : (
                  <>
                    <button 
                      className="load-more-btn"
                      onClick={() => fetchExplore(true)}
                    >
                      Load More Members
                    </button>
                  </>
                )}
              </div>
            )}
          </>
        ) : activeTab === 'connections' ? (
          <div className="networking-category-section reveal-section">
            <h2 className="section-title">My Connections</h2>
            <div className="networking-grid">
              {myConnections.length > 0 ? (
                myConnections.map((user, index) => (
                  <OtherMemberCard key={user.id} user={user} connectionStatus="connected" style={{"--i": index}} />
                ))
              ) : (
                <div className="no-results">You haven't connected with anyone yet.</div>
              )}
            </div>
          </div>
        ) : (
          <div className="requests-container">

            {/* ── INCOMING ─────────────────────────────────────── */}
            <div className="requests-section incoming-section">
              <div className="requests-section-header">
                <div className="req-section-label">
                  <span className="req-section-icon">📥</span>
                  <h2 className="section-title">Incoming Requests</h2>
                  {requests.incoming.length > 0 && (
                    <span className="req-count-badge">{requests.incoming.length}</span>
                  )}
                </div>
                <p className="req-section-sub">
                  {requests.incoming.length > 0
                    ? `${requests.incoming.length} people want to connect with you`
                    : "You're all caught up"}
                </p>
              </div>
              <div className="request-list">
                <AnimatePresence>
                  {requests.incoming.length > 0 ? (
                    requests.incoming
                      .map(u => ({ ...u, priority: getPriorityScore(u) }))
                      .sort((a, b) => b.priority - a.priority)
                      .map((user, i) => (
                        <RequestCard
                          key={user.id}
                          user={user}
                          onAccept={() => handleRespond(user.id, 'accepted')}
                          onIgnore={() => handleRespond(user.id, 'rejected')}
                          index={i}
                        />
                      ))
                  ) : (
                    <div className="empty-state">
                      <div className="empty-icon-line"></div>
                      <p>No incoming requests</p>
                      <span>You're all caught up</span>
                    </div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            {/* ── SENT INVITATIONS ────────────────────────────── */}
            <div className="requests-section outgoing-section">
              <div className="requests-section-header">
                <div className="req-section-label">
                  <span className="req-section-icon">📤</span>
                  <h2 className="section-title">Sent Invitations</h2>
                  {requests.outgoing.length > 0 && (
                    <span className="req-count-badge outgoing">{requests.outgoing.length}</span>
                  )}
                </div>
                <p className="req-section-sub">
                  {requests.outgoing.length > 0
                    ? `Waiting on ${requests.outgoing.length} response${requests.outgoing.length > 1 ? 's' : ''}`
                    : "No pending invitations"}
                </p>
              </div>
              <div className="request-list">
                <AnimatePresence>
                  {requests.outgoing.length > 0 ? (
                    requests.outgoing.map((user, i) => (
                      <RequestCard key={user.id} user={user} isOutgoing index={i} />
                    ))
                  ) : (
                    <div className="empty-state">
                      <p>No pending sent requests</p>
                    </div>
                  )}
                </AnimatePresence>
              </div>
            </div>

          </div>
        )}
      </div>
    </div>
  );
}

export default Networking;
