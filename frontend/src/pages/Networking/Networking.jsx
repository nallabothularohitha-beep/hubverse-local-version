import { useState, useEffect, useCallback, useRef } from "react";
import { useThrottle } from "../../hooks/usePerformance";
import NetworkingFilterBar from "../../components/Networking/NetworkingFilterBar";
import SpeakerCard from "../../components/Networking/SpeakerCard.jsx";
import OtherMemberCard from "../../components/Networking/OtherMemberCard.jsx";
import RequestCard from "../../components/Networking/RequestCard.jsx";
import { SpeakerCardSkeleton, MemberCardSkeleton } from "../../components/Skeletons/HighFidelitySkeletons";
import { db, auth } from "../../config/firebase";
import { collection, query, where, getDocs, getDoc, doc, updateDoc, setDoc, serverTimestamp, or, onSnapshot } from "firebase/firestore";
import DataCipher from "../../utils/DataCipher";
import IdentityService from "../../services/IdentityService";
import { limit, startAfter, orderBy } from "firebase/firestore";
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
  const prevCountRef = useRef(0); // tracks user count before load-more

  const [debouncedSearch, setDebouncedSearch] = useState("");

  // ─── CINEMATIC SCROLL LAYER ──────────────────────────────────────────────
  // ready = data has loaded and cards are in the DOM
  const scrollReady = !loading && networkUsers.length > 0;
  useNetworkingScrollFX(containerRef, scrollReady, activeTab);
  // ─────────────────────────────────────────────────────────────────────────

  // Search Debouncing (Turbo Economy Mode)
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
    }, 400);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // 🧠 INTELLIGENT MATCH SYSTEM (Backend Logic)
  const calculateMatchScore = (me, other) => {
    let score = 0;
    // --- QUALITY FIRST BOOSTS ---
    if (other?.email && other.email.includes("@")) score += 50; // Reachable Profile
    if (other?.last_platform === "Web") score += 30;           // Active User
    
    if (me?.branch === other?.branch) score += 30;
    if (me?.year === other?.year) score += 20;
    
    const commonSkills = (me?.skills || []).filter(s =>
      (other?.skills || []).includes(s)
    );
    score += commonSkills.length * 15;
    
    return score;
  };

  // Fetch Explore Users
  const fetchExplore = useCallback(async (isLoadMore = false) => {
    if (activeTab !== 'explore') return;
    const cacheKey = "discovery_cache_v5";
    const cacheTimeKey = "discovery_cache_time_v5";

    if (isLoadMore) {
      setLoadingMore(true);
    } else {
      setLoading(true);
      // ANTI-FLICKER: Don't clear users if searching, only if changing category
      if (!debouncedSearch) {
        setNetworkUsers([]);
      }
      setLastVisible(null);
      setHasMore(true);

      // Check Cache for Initial Load
      if (!debouncedSearch && activeFilter === 'all') {
        console.log("📡 DISCOVERY: Initializing Fresh Pulse (Cache v5)...");
        const cache = localStorage.getItem(cacheKey);
        const cacheTime = localStorage.getItem(cacheTimeKey);
        if (cache && cacheTime && (Date.now() - parseInt(cacheTime) < 30 * 60 * 1000)) {
          setNetworkUsers(JSON.parse(cache));
          setLoading(false);
          return;
        }
      }
    }

    const fetchUsers = async () => {
      // Economy Batching: 20 for discovery (requested), 100 for deep-scan search
      const batchSize = debouncedSearch ? 100 : 20;
      let constraints = [limit(batchSize)];
      
      // Removed orderBy("roll_no") because encrypted strings cannot be sorted meaningfully 
      // and it excludes users who haven't set a roll number yet.

      if (isLoadMore && lastVisible) constraints.push(startAfter(lastVisible));
      
      let q = query(collection(db, "users"), ...constraints);
      return getDocs(q);
    };

    try {
      const snapshot = await fetchUsers();
      const allDocs = snapshot.docs;

      const currentBatchSize = debouncedSearch ? 100 : 20;
      if (allDocs.length > 0) {
        setLastVisible(allDocs[allDocs.length - 1]);
        setHasMore(allDocs.length >= currentBatchSize);
      } else {
        setHasMore(false);
      }

      const decryptedRawUsers = await Promise.all(allDocs.map(async doc => {
        const data = doc.data();
        let rawName = await DataCipher.decrypt(data.name);
        if (!rawName) rawName = data.name || "";
        
        const cleanName = (typeof rawName === 'string') 
          ? rawName.replace(/^[a-z0-9]{10}\s+/i, "").trim()
          : String(rawName || "");

        const rawRole = (data.role || "student").toLowerCase();

        const [decryptedPic, decryptedGPic, decryptedRoll, decryptedBranch, decryptedYear] = await Promise.all([
          DataCipher.decrypt(data.picture),
          DataCipher.decrypt(data.google_picture),
          DataCipher.decrypt(data.roll_no),
          DataCipher.decrypt(data.branch),
          DataCipher.decrypt(data.year)
        ]);

        return { 
          id: doc.id, 
          ...data,
          role: rawRole,
          picture: decryptedPic,
          google_picture: decryptedGPic,
          roll_no: decryptedRoll,
          name: cleanName,
          branch: decryptedBranch || data.branch,
          year: decryptedYear || data.year
        };
      }));

      const filteredUsers = decryptedRawUsers.filter(u => u.name && u.name.trim() !== "" && u.email); // 🧹 GHOST FILTER

      // 🧠 SEARCH OPTIMIZATION: Filter first, enrich later
      let usersToEnrich = filteredUsers;
      if (debouncedSearch) {
        const s = debouncedSearch.toLowerCase();
        usersToEnrich = filteredUsers.filter(u => 
          (u.name && u.name.toLowerCase().includes(s)) || 
          (u.branch && u.branch.toLowerCase().includes(s))
        );
      }

      // Only enrich the final matched candidates (max 20 to keep it fast)
      const enrichedUsers = await IdentityService.getDetailsBatch(usersToEnrich.slice(0, 20));
      console.log(`📡 RAW FETCH: Found ${enrichedUsers.length} matches.`);
      
      const finalUsers = enrichedUsers
        .map(u => {
          const rawPic = (u.picture && u.picture.trim() !== "" && !u.picture.includes('profile_network_profilr.svg')) ? u.picture : null;
          const googlePic = (u.google_picture && u.google_picture.trim() !== "" && !u.google_picture.includes('profile_network_profilr.svg')) ? u.google_picture : null;
          const avatar = rawPic || googlePic || `https://ui-avatars.com/api/?name=${encodeURIComponent(u.name)}&background=random&color=fff&bold=true`;
          const type = rawPic ? "UPLOAD" : (googlePic ? "GOOGLE" : "INITIALS");

          return { ...u, avatar, photoType: type };
        })
        .sort((a, b) => (a.name || "").localeCompare(b.name || ""));

      const storedUser = localStorage.getItem("user");
      const currentUserData = storedUser ? JSON.parse(storedUser) : null;
      const myId = currentUserData?.uid || currentUserData?.id;
      const myIds = [myId, currentUserData?.roll_no].filter(Boolean);
      let processedUsers = finalUsers.filter(u => !myIds.includes(u.id) && !myIds.includes(u.roll_no));
      
      const me = currentUserData;
      processedUsers = processedUsers.map(u => {
        const score = calculateMatchScore(me, u);
        return {
          ...u,
          matchScore: score,
          badge: score > 50 ? "🔥 Strong Match" : u.badge
        };
      }).sort((a, b) => b.matchScore - a.matchScore);

      if (activeFilter !== 'all') {
        processedUsers = processedUsers.filter(u => {
          const r = u.role?.toLowerCase();
          if (activeFilter === 'student') return r === 'user' || r === 'student';
          return r === activeFilter;
        });
      }


      if (isLoadMore) {
        setNetworkUsers(prev => {
          // Global Deduplication: Only add users not already in the list
          const existingIds = new Set(prev.map(u => u.id));
          const newUniqueUsers = processedUsers.filter(u => !existingIds.has(u.id));
          
          prevCountRef.current = prev.length;
          const combined = [...prev, ...newUniqueUsers];
          
          // Re-sort to maintain match score order
          return combined.sort((a, b) => (b.matchScore || 0) - (a.matchScore || 0));
        });
      } else {
        setNetworkUsers(processedUsers);
        if (!debouncedSearch && activeFilter === 'all') {
          console.log("📡 DISCOVERY: Anchoring Fresh Data (Cache v5)...");
          localStorage.setItem(cacheKey, JSON.stringify(processedUsers));
          localStorage.setItem(cacheTimeKey, Date.now().toString());
        }
      }
    } catch (error) {
      console.error("Discovery Engine Failure:", error);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [activeTab, activeFilter, debouncedSearch, lastVisible]);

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

  // MASTER SOCIAL STREAM (Reactive Pulse v8 - Deep Resolve)
  useEffect(() => {
    const storedUser = localStorage.getItem('user');
    const currentUser = storedUser ? JSON.parse(storedUser) : null;
    const myId = currentUser?.uid || currentUser?.id;
    if (!myId) return;

    console.log("📡 NETWORKING PULSE: Initializing deep-resolve social stream...");

    const socialQuery = query(
      collection(db, "connections"), 
      or(where("senderId", "==", myId), where("receiverId", "==", myId))
    );
    
    const unsubSocial = onSnapshot(socialQuery, async (snap) => {
      try {
        const allDocs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        
        const fetchUserWithCache = async (targetId) => {
          const cacheKey = `hub_net_user_${targetId}`;
          const cached = sessionStorage.getItem(cacheKey);
          if (cached) return JSON.parse(cached);
          
          const s = await getDoc(doc(db, "users", targetId));
          if (s.exists()) {
            const payload = { id: s.id, ...s.data() };
            sessionStorage.setItem(cacheKey, JSON.stringify(payload));
            return payload;
          }
          return null;
        };

        const resolveList = async (docs, idKey) => {
          const ids = docs.map(d => d[idKey]);
          if (ids.length === 0) return [];
          const resolved = await Promise.all(ids.map(id => fetchUserWithCache(id)));
          
          return Promise.all(resolved.filter(Boolean).map(async data => {
            let rawName = await DataCipher.decrypt(data?.name);
            if (!rawName) rawName = data?.name || "Community Member";
            
            const cleanName = (typeof rawName === 'string')
              ? rawName.replace(/^[a-z0-9]{10}\s+/i, "").trim()
              : String(rawName || "");

            const [decryptedEmail, decryptedBranch] = await Promise.all([
              DataCipher.decrypt(data?.email),
              DataCipher.decrypt(data?.branch)
            ]);

            return {
              ...data,
              id: data.id,
              name: cleanName,
              email: decryptedEmail || data?.email,
              branch: decryptedBranch || data?.branch,
              avatar: (data?.picture && data.picture.trim() !== "" && !data.picture.includes('svg')) 
                ? data.picture 
                : (data?.google_picture || `https://ui-avatars.com/api/?name=${encodeURIComponent(cleanName)}&background=random&color=fff`)
            };
          }));
        };

        const acceptedDocs = allDocs.filter(d => d.status === 'accepted');
        const pendingDocs = allDocs.filter(d => d.status === 'pending');

        const myConnsResolved = await Promise.all(acceptedDocs.map(d => fetchUserWithCache(d.senderId === myId ? d.receiverId : d.senderId)));
        
        const myConnsProcessed = await Promise.all(myConnsResolved.filter(Boolean).map(async data => {
          let rawName = await DataCipher.decrypt(data?.name);
          if (!rawName) rawName = data?.name || "Member";
          
          const cleanName = (typeof rawName === 'string')
            ? rawName.replace(/^[a-z0-9]{10}\s+/i, "").trim()
            : String(rawName || "");

          const decryptedEmail = await DataCipher.decrypt(data?.email);

          return {
            ...data,
            name: cleanName,
            email: decryptedEmail || data?.email,
            avatar: (data?.picture && data.picture.trim() !== "" && !data.picture.includes('svg')) ? data.picture : (data?.google_picture || `https://ui-avatars.com/api/?name=${encodeURIComponent(cleanName)}&background=random`)
          };
        }));

        setMyConnections(myConnsProcessed);

        const incoming = await resolveList(pendingDocs.filter(d => d.receiverId === myId), 'senderId');
        const outgoing = await resolveList(pendingDocs.filter(d => d.senderId === myId), 'receiverId');
        
        setRequests({ incoming, outgoing });
      } catch (err) {
        console.error("Networking Pulse Error:", err);
      }
    });

    return () => unsubSocial();
  }, [activeTab]);

  const handleConnect = useThrottle(async (receiverId) => {
    const storedUser = localStorage.getItem('user');
    if (!storedUser) return alert("Please login to connect!");
    
    const currentUser = JSON.parse(storedUser);
    const senderId = currentUser.uid || currentUser.id;

    try {
      const sortedIds = [senderId, receiverId].sort();
      const docId = `${sortedIds[0]}_${sortedIds[1]}`;
      
      const connRef = doc(db, "connections", docId);
      const connSnap = await getDoc(connRef);

      if (connSnap.exists()) {
        alert(`Status: ${connSnap.data().status}`);
        return;
      }

      const targetUser = networkUsers.find(u => u.id === receiverId);
      if (targetUser) {
        setRequests(prev => ({
          ...prev,
          outgoing: [...prev.outgoing, targetUser]
        }));
      }

      await setDoc(connRef, {
        senderId,
        receiverId,
        status: 'pending',
        timestamp: serverTimestamp()
      });
      console.log("DEBUG: Connection synced to cloud.");
    } catch (err) {
      console.error("Cloud connect error:", err);
      setRequests(prev => ({
        ...prev,
        outgoing: prev.outgoing.filter(u => u.id !== receiverId)
      }));
      alert("Failed to send request. Checking connection...");
    }
  }, 2000);

  const handleRespond = useThrottle(async (receiverId, action) => {
    const storedUser = localStorage.getItem('user');
    const currentUser = JSON.parse(storedUser);
    const myId = currentUser.uid || currentUser.id;

    try {
      const sortedIds = [myId, receiverId].sort();
      const docId = `${sortedIds[0]}_${sortedIds[1]}`;
      
      setRequests(prev => ({
        ...prev,
        incoming: prev.incoming.filter(u => u.id !== receiverId)
      }));

      const connRef = doc(db, "connections", docId);
      await updateDoc(connRef, {
        status: action,
        updatedAt: serverTimestamp()
      });
      console.log(`DEBUG: Request ${action} synced to cloud.`);
    } catch (err) {
      console.error("Cloud respond error:", err);
      alert("Failed to update status. Please try again.");
    }
  }, 2000);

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
