import React, { useState, useEffect, useMemo, useCallback } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import {
  Calendar,
  Search,
  Plus,
  Lock,
  Unlock,
  Eye,
  Edit,
  Users,
  Trash2,
  Filter,
  CheckCircle2,
  Clock,
  Building2,
  DollarSign,
  Tag,
  AlertCircle,
  AlertTriangle,
  X,
  LayoutGrid,
  List
} from "lucide-react";
import {
  collection,
  getDocs,
  doc,
  updateDoc,
  deleteDoc,
  addDoc,
  serverTimestamp,
  query,
  where
} from "firebase/firestore";
import { db, auth } from "../../config/firebase";
import HeadAdminNav from "./HeadAdminNav";
import HostEventManagementCard from "../../components/Host/HostEventManagementCard";
import ShareModal from "../../components/Host/ShareModal";
import EliteBroadcaster from "../../components/Host/EliteBroadcaster";
import "./HeadAdmin.css";

export default function HeadAdminEvents() {
  const navigate = useNavigate();

  const [events, setEvents] = useState([]);
  const [registrationsCountMap, setRegistrationsCountMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all"); // 'all' | 'open' | 'closed'
  const [typeFilter, setTypeFilter] = useState("all"); // 'all' | 'paid' | 'free' | 'team' | 'individual'
  const [viewMode, setViewMode] = useState("grid"); // Default to rich card grid view like Admin
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [deleteModalEvent, setDeleteModalEvent] = useState(null);

  // Modals for Share & Broadcast Announce
  const [shareModal, setShareModal] = useState({ isOpen: false, event: null, mode: "qr" });
  const [announceModal, setAnnounceModal] = useState({ isOpen: false, eventId: null, title: "" });

  // ── FORMAT EVENT DATE HELPER ───────────────────────────────────────────────
  const formatEventDate = (ev) => {
    if (!ev) return "TBD";

    if (ev.start_timestamp) {
      const ts = ev.start_timestamp;
      const d = ts.seconds ? new Date(ts.seconds * 1000) : (typeof ts.toDate === "function" ? ts.toDate() : new Date(ts));
      if (!isNaN(d.getTime())) {
        return d.toLocaleDateString("en-IN", { month: "short", day: "numeric", year: "numeric" });
      }
    }

    const rawDate =
      ev.startDate ||
      ev.start_date ||
      ev.date ||
      (Array.isArray(ev.dates) ? ev.dates[0] : ev.dates) ||
      ev.start_time ||
      ev.formattedDate;

    if (rawDate) {
      if (typeof rawDate === "object" && rawDate !== null && rawDate.seconds) {
        const d = new Date(rawDate.seconds * 1000);
        if (!isNaN(d.getTime())) {
          return d.toLocaleDateString("en-IN", { month: "short", day: "numeric", year: "numeric" });
        }
      }

      const d = new Date(rawDate);
      if (!isNaN(d.getTime())) {
        return d.toLocaleDateString("en-IN", { month: "short", day: "numeric", year: "numeric" });
      }

      if (typeof rawDate === "string" && rawDate.trim().length > 0) {
        return rawDate.trim();
      }
    }

    if (ev.createdAt || ev.created_at || ev.timestamp) {
      const fallbackTs = ev.createdAt || ev.created_at || ev.timestamp;
      const d = fallbackTs?.seconds ? new Date(fallbackTs.seconds * 1000) : new Date(fallbackTs);
      if (d && !isNaN(d.getTime())) {
        return d.toLocaleDateString("en-IN", { month: "short", day: "numeric", year: "numeric" });
      }
    }

    return "TBD";
  };

  // ── FETCH ALL EVENTS FROM FIRESTORE ───────────────────────────────────────
  const fetchAllEvents = useCallback(async () => {
    setLoading(true);
    try {
      // 1. Fetch events collection
      const eventsSnap = await getDocs(collection(db, "events")).catch(() => ({ docs: [] }));
      const eventsList = eventsSnap.docs.map(d => ({ id: d.id, collectionName: "events", ...d.data() }));

      // 2. Fetch fests collection (if any standalone fests)
      const festsSnap = await getDocs(collection(db, "fests")).catch(() => ({ docs: [] }));
      const festsList = festsSnap.docs.map(d => ({ id: d.id, collectionName: "fests", isFest: true, ...d.data() }));

      // Combine and eliminate duplicates by ID
      const eventMap = new Map();
      [...eventsList, ...festsList].forEach(item => {
        if (!eventMap.has(item.id)) {
          eventMap.set(item.id, item);
        }
      });

      const allEventsList = Array.from(eventMap.values());

      // 3. Fetch registrations to calculate actual attendee counts per event
      const regsSnap = await getDocs(collection(db, "registrations")).catch(() => ({ docs: [] }));
      const countMap = {};
      regsSnap.docs.forEach(d => {
        const data = d.data();
        const evId = data.eventId || data.event_id || data.event;
        if (evId) {
          countMap[evId] = (countMap[evId] || 0) + 1;
        }
      });

      setRegistrationsCountMap(countMap);
      setEvents(allEventsList);
    } catch (err) {
      console.error("Error fetching all events for HeadAdmin:", err);
      setEvents([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAllEvents();
  }, [fetchAllEvents]);

  // ── FILTER LOGIC ─────────────────────────────────────────────────────────
  const filteredEvents = useMemo(() => {
    return events.filter(ev => {
      const title = (ev.title || ev.name || "").toLowerCase();
      const organizer = (ev.organizer || ev.institute || ev.college || ev.createdBy || "").toLowerCase();
      const category = (ev.category || ev.type || "").toLowerCase();
      const venue = (ev.venue || ev.location || "").toLowerCase();
      const searchLower = searchTerm.toLowerCase();

      const matchesSearch =
        !searchTerm ||
        title.includes(searchLower) ||
        organizer.includes(searchLower) ||
        category.includes(searchLower) ||
        venue.includes(searchLower);

      const isClosed = Boolean(ev.registrationClosed || ev.status === "closed" || ev.status === "ended");
      let matchesStatus = true;
      if (statusFilter === "open") matchesStatus = !isClosed;
      else if (statusFilter === "closed") matchesStatus = isClosed;

      const isPaid = Boolean(ev.isPaidEvent || ev.is_paid || (ev.price && Number(ev.price) > 0) || (ev.eventFee && Number(ev.eventFee) > 0));
      const isTeam = ev.registrationType === "team";
      let matchesType = true;
      if (typeFilter === "paid") matchesType = isPaid;
      else if (typeFilter === "free") matchesType = !isPaid;
      else if (typeFilter === "team") matchesType = isTeam;
      else if (typeFilter === "individual") matchesType = !isTeam;

      return matchesSearch && matchesStatus && matchesType;
    });
  }, [events, searchTerm, statusFilter, typeFilter]);

  // ── STATS CALCULATION ────────────────────────────────────────────────────
  const stats = useMemo(() => {
    const total = events.length;
    const openCount = events.filter(ev => !ev.registrationClosed && ev.status !== "closed" && ev.status !== "ended").length;
    const closedCount = total - openCount;
    const totalAttendees = Object.values(registrationsCountMap).reduce((a, b) => a + b, 0);

    return { total, openCount, closedCount, totalAttendees };
  }, [events, registrationsCountMap]);

  // ── TOGGLE REGISTRATION STATUS ───────────────────────────────────────────
  const handleToggleRegistration = async (eventItem) => {
    const newClosedState = !eventItem.registrationClosed;
    setActionLoadingId(eventItem.id);

    try {
      const targetCol = eventItem.collectionName || "events";
      await updateDoc(doc(db, targetCol, eventItem.id), {
        registrationClosed: newClosedState,
        updatedAt: serverTimestamp()
      });

      setEvents(prev => prev.map(ev => ev.id === eventItem.id ? { ...ev, registrationClosed: newClosedState } : ev));

      // Audit Log
      await addDoc(collection(db, "security_audit"), {
        action: newClosedState ? "EVENT_REGISTRATION_CLOSED" : "EVENT_REGISTRATION_OPENED",
        actor: auth.currentUser?.email || "HeadAdmin",
        target: eventItem.title || eventItem.id,
        targetId: eventItem.id,
        status: newClosedState ? "CLOSED" : "OPENED",
        severity: "INFO",
        timestamp: serverTimestamp(),
        time: new Date().toLocaleString()
      }).catch(e => console.warn("Audit log write failed:", e));

    } catch (err) {
      console.error("Failed to toggle registration status:", err);
      alert("Error updating event status: " + err.message);
    } finally {
      setActionLoadingId(null);
    }
  };

  // ── DELETE EVENT ─────────────────────────────────────────────────────────
  const handleDeleteEvent = (eventItem) => {
    setDeleteModalEvent(eventItem);
  };

  const confirmDeleteEvent = async () => {
    if (!deleteModalEvent) return;
    const eventItem = deleteModalEvent;
    const evTitle = eventItem.title || eventItem.name || "Untitled Event";

    setActionLoadingId(eventItem.id);
    try {
      const targetCol = eventItem.collectionName || "events";
      await deleteDoc(doc(db, targetCol, eventItem.id));

      setEvents(prev => prev.filter(ev => ev.id !== eventItem.id));

      const hostUid = eventItem.hostUid || eventItem.createdBy || eventItem.userId || null;
      const hostEmail = eventItem.hostEmail || eventItem.creatorEmail || eventItem.organizerEmail || null;

      // Audit Log for Event Admin Recent Activity
      await addDoc(collection(db, "audit_logs"), {
        action: "EVENT_DELETED_BY_ADMIN",
        details: `Event "${evTitle}" was deleted by Head Admin (${auth.currentUser?.email || "Head Admin"}).`,
        eventId: eventItem.id,
        eventTitle: evTitle,
        eventOwnerUid: hostUid,
        eventOwnerEmail: hostEmail,
        performedBy: { uid: auth.currentUser?.uid, email: auth.currentUser?.email, role: "headadmin" },
        performed_by: { uid: hostUid || auth.currentUser?.uid, email: hostEmail || auth.currentUser?.email },
        timestamp: serverTimestamp()
      }).catch(e => console.warn("Audit log write failed:", e));

      // Security Audit
      await addDoc(collection(db, "security_audit"), {
        action: "EVENT_DELETED",
        actor: auth.currentUser?.email || "HeadAdmin",
        target: evTitle,
        targetId: eventItem.id,
        status: "DELETED",
        severity: "CRITICAL",
        timestamp: serverTimestamp(),
        time: new Date().toLocaleString()
      }).catch(e => console.warn("Security audit log write failed:", e));

      if (hostUid) {
        await addDoc(collection(db, "notifications"), {
          userId: hostUid,
          title: "Event Deleted by Admin",
          message: `Your event "${evTitle}" was deleted by Head Admin (${auth.currentUser?.email || "Head Admin"}).`,
          type: "event_deleted",
          eventId: eventItem.id,
          createdAt: serverTimestamp(),
          read: false
        }).catch(() => {});
      }

      setDeleteModalEvent(null);
    } catch (err) {
      console.error("Failed to delete event:", err);
      alert("Failed to delete event: " + err.message);
    } finally {
      setActionLoadingId(null);
    }
  };

  // ── EXPORT ATTENDEE MANIFEST CSV ──────────────────────────────────────────
  const handleExportStats = async (eventId, title) => {
    try {
      const q = query(collection(db, "registrations"), where("eventId", "==", eventId));
      const snap = await getDocs(q);
      const list = snap.docs.map(d => d.data());

      const headers = ["Ticket ID", "Name", "Email", "Phone", "Status", "Registered At"];
      const rows = list.map(r => [
        r.ticketId || r.regId || "",
        r.userName || r.name || "",
        r.userEmail || r.email || "",
        r.userPhone || r.phone || "",
        r.status || "CONFIRMED",
        r.registeredAt ? (r.registeredAt.seconds ? new Date(r.registeredAt.seconds * 1000).toLocaleString() : new Date(r.registeredAt).toLocaleString()) : ""
      ]);

      const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map(e => e.map(cell => `"${cell}"`).join(","))].join("\n");
      const encodedUri = encodeURI(csvContent);
      const link = document.createElement("a");
      link.setAttribute("href", encodedUri);
      link.setAttribute("download", `Attendee_Manifest_${title || eventId}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      console.error("Export error:", err);
      alert("Failed to export attendees: " + err.message);
    }
  };

  return (
    <div className="ha-page-wrapper">
      <div className="ha-blob ha-blob-1" />
      <div className="ha-blob ha-blob-2" />

      <HeadAdminNav />

      <main className="ha-content-container">
        {/* Header Block */}
        <div className="ha-header-block">
          <div className="ha-header-eyebrow">
            <span className="ha-header-eyebrow-dot" />
            <span>GLOBAL EVENT REGISTRY & GOVERNANCE</span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: 16 }}>
            <div>
              <h1 className="ha-header-title">Master Events Directory</h1>
              <p className="ha-header-subtitle">
                Comprehensive directory and real-time management of all campus events, fests, and sub-events.
              </p>
            </div>
            <button
              className="ha-action-btn"
              onClick={() => navigate("/headadmin/host/create")}
            >
              <Plus size={18} /> Create New Event
            </button>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="ha-stats-grid">
          <div className="ha-stat-card">
            <div className="ha-stat-card-top">
              <span className="ha-stat-label">TOTAL HOSTED EVENTS</span>
              <div className="ha-stat-icon-wrap">
                <Calendar size={22} />
              </div>
            </div>
            <div className="ha-stat-value">{stats.total}</div>
            <div className="ha-stat-sub">Across all registered nodes</div>
          </div>

          <div className="ha-stat-card">
            <div className="ha-stat-card-top">
              <span className="ha-stat-label">OPEN REGISTRATIONS</span>
              <div className="ha-stat-icon-wrap">
                <CheckCircle2 size={22} />
              </div>
            </div>
            <div className="ha-stat-value">{stats.openCount}</div>
            <div className="ha-stat-sub">Currently accepting participants</div>
          </div>

          <div className="ha-stat-card">
            <div className="ha-stat-card-top">
              <span className="ha-stat-label">CLOSED / CONCLUDED</span>
              <div className="ha-stat-icon-wrap">
                <Lock size={22} />
              </div>
            </div>
            <div className="ha-stat-value">{stats.closedCount}</div>
            <div className="ha-stat-sub">Registration completed</div>
          </div>

          <div className="ha-stat-card">
            <div className="ha-stat-card-top">
              <span className="ha-stat-label">TOTAL PARTICIPANTS</span>
              <div className="ha-stat-icon-wrap">
                <Users size={22} />
              </div>
            </div>
            <div className="ha-stat-value">{stats.totalAttendees}</div>
            <div className="ha-stat-sub">Aggregated platform tickets</div>
          </div>
        </div>

        {/* Toolbar & Filters */}
        <div className="ha-toolbar">
          <div className="ha-search-box" style={{ flex: 1, minWidth: 260 }}>
            <Search size={18} className="ha-search-icon" />
            <input
              type="text"
              placeholder="Search event title, organizer, category, or venue..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="ha-search-input"
            />
          </div>

          <div className="ha-toolbar-actions">
            {/* Status Filter */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="ha-search-input"
              style={{ paddingLeft: 12, paddingRight: 12, minWidth: 140, height: 42, background: "#FFF1E1" }}
            >
              <option value="all">All Statuses</option>
              <option value="open">Open Only</option>
              <option value="closed">Closed Only</option>
            </select>

            {/* Type Filter */}
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="ha-search-input"
              style={{ paddingLeft: 12, paddingRight: 12, minWidth: 140, height: 42, background: "#FFF1E1" }}
            >
              <option value="all">All Event Types</option>
              <option value="paid">Paid Events</option>
              <option value="free">Free Events</option>
              <option value="team">Team Events</option>
              <option value="individual">Individual Events</option>
            </select>

            {/* View Toggle */}
            <div style={{ display: "flex", gap: 4, background: "rgba(139, 90, 43, 0.08)", padding: 4, borderRadius: 10 }}>
              <button
                type="button"
                className={`ha-nav-icon-btn ${viewMode === "table" ? "active" : ""}`}
                style={{ borderRadius: 8, padding: "6px 10px", background: viewMode === "table" ? "#8E5945" : "transparent", color: viewMode === "table" ? "#FFF" : "#8E5945" }}
                onClick={() => setViewMode("table")}
                title="Table View"
              >
                <List size={18} />
              </button>
              <button
                type="button"
                className={`ha-nav-icon-btn ${viewMode === "grid" ? "active" : ""}`}
                style={{ borderRadius: 8, padding: "6px 10px", background: viewMode === "grid" ? "#8E5945" : "transparent", color: viewMode === "grid" ? "#FFF" : "#8E5945" }}
                onClick={() => setViewMode("grid")}
                title="Grid View"
              >
                <LayoutGrid size={18} />
              </button>
            </div>
          </div>
        </div>

        {/* Content Section */}
        <div className="ha-table-card">
          {loading ? (
            <div style={{ padding: "60px 20px", textAlign: "center", color: "#8C7B72", fontSize: 14 }}>
              Loading platform events...
            </div>
          ) : filteredEvents.length === 0 ? (
            <div style={{ padding: "60px 20px", textAlign: "center" }}>
              <Calendar size={40} color="#8E5945" style={{ opacity: 0.4, marginBottom: 12 }} />
              <p style={{ margin: 0, fontWeight: 700, color: "#2C1B12", fontSize: 16 }}>
                {searchTerm || statusFilter !== "all" || typeFilter !== "all" ? "No matching events found" : "No events created yet"}
              </p>
              <p style={{ margin: "6px 0 0", color: "#8C7B72", fontSize: 13 }}>
                {searchTerm || statusFilter !== "all" || typeFilter !== "all"
                  ? "Try clearing filters or changing your search term."
                  : "Click 'Create New Event' to publish the first event."}
              </p>
            </div>
          ) : viewMode === "table" ? (
            <table className="ha-table">
              <thead>
                <tr>
                  <th>Event & Category</th>
                  <th>Organizer / Campus</th>
                  <th>Date & Venue</th>
                  <th>Pricing</th>
                  <th>Attendees</th>
                  <th>Status</th>
                  <th style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredEvents.map(ev => {
                  const title = ev.title || ev.name || "Untitled Event";
                  const organizer = ev.organizer || ev.institute || ev.college || ev.createdBy || "Global";
                  const dateStr = formatEventDate(ev);
                  const isClosed = Boolean(ev.registrationClosed || ev.status === "closed" || ev.status === "ended");
                  const isPaid = Boolean(ev.isPaidEvent || ev.is_paid || (ev.price && Number(ev.price) > 0) || (ev.eventFee && Number(ev.eventFee) > 0));
                  const feeVal = ev.eventFee !== undefined ? ev.eventFee : (ev.price || 0);
                  const registeredCount = registrationsCountMap[ev.id] || 0;
                  const capacityStr = ev.capacity || ev.maxAttendees || "Unlimited";

                  return (
                    <tr key={ev.id}>
                      <td>
                        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                          {ev.posterUrl ? (
                            <img
                              src={ev.posterUrl}
                              alt={title}
                              style={{ width: 44, height: 44, borderRadius: 10, objectFit: "cover", flexShrink: 0, border: "1px solid rgba(0,0,0,0.1)" }}
                            />
                          ) : (
                            <div style={{ width: 44, height: 44, borderRadius: 10, background: "rgba(142,89,69,0.12)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, color: "#8E5945" }}>
                              <Calendar size={20} />
                            </div>
                          )}
                          <div>
                            <div style={{ fontWeight: 700, color: "#2C1B12", fontSize: 14 }}>{title}</div>
                            <div style={{ display: "flex", gap: 6, marginTop: 4, alignItems: "center" }}>
                              <span className="ha-badge" style={{ background: "rgba(142,89,69,0.1)", color: "#8E5945", fontSize: 11, padding: "2px 6px" }}>
                                {ev.category || "General"}
                              </span>
                              {ev.registrationType === "team" && (
                                <span className="ha-badge" style={{ background: "rgba(59,130,246,0.1)", color: "#2563EB", fontSize: 11, padding: "2px 6px" }}>
                                  Team Event
                                </span>
                              )}
                              {ev.isFest && (
                                <span className="ha-badge" style={{ background: "rgba(168,85,247,0.1)", color: "#9333EA", fontSize: 11, padding: "2px 6px" }}>
                                  Fest
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span style={{ fontWeight: 600, color: "#4E3E34", fontSize: 13, display: "flex", alignItems: "center", gap: 6 }}>
                          <Building2 size={14} color="#8C7B72" /> {organizer}
                        </span>
                      </td>
                      <td>
                        <div style={{ fontSize: 13, color: "#4E3E34" }}>{dateStr}</div>
                        <div style={{ fontSize: 12, color: "#8C7B72", marginTop: 2 }}>{ev.venue || ev.location || "Online"}</div>
                      </td>
                      <td>
                        <span style={{ fontWeight: 700, color: isPaid ? "#8E5945" : "#16A34A", fontSize: 13 }}>
                          {isPaid ? `₹${feeVal}` : "FREE"}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 700, color: "#2C1B12" }}>
                          <Users size={14} color="#8E5945" /> {registeredCount} <span style={{ color: "#8C7B72", fontWeight: 400 }}>/ {capacityStr}</span>
                        </div>
                      </td>
                      <td>
                        <span className={`ha-badge ${isClosed ? "ha-badge--warning" : "ha-badge--success"}`}>
                          {isClosed ? <Lock size={12} /> : <CheckCircle2 size={12} />}
                          {isClosed ? "Closed" : "Open"}
                        </span>
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 6 }}>
                          <button
                            className="ha-action-btn"
                            style={{ padding: 6, background: "transparent", color: "#8E5945", border: "1px solid rgba(142,89,69,0.2)" }}
                            onClick={() => window.open(`/event/register?event=${ev.id}`, "_blank")}
                            title="Preview Public Page"
                          >
                            <Eye size={15} />
                          </button>
                          <button
                            className="ha-action-btn"
                            style={{ padding: 6, background: "transparent", color: "#8E5945", border: "1px solid rgba(142,89,69,0.2)" }}
                            onClick={() => navigate(`/headadmin/host/attendees/${ev.id}`)}
                            title="View Attendees & Check-ins"
                          >
                            <Users size={15} />
                          </button>
                          <button
                            className="ha-action-btn"
                            style={{ padding: 6, background: "transparent", color: "#8E5945", border: "1px solid rgba(142,89,69,0.2)" }}
                            onClick={() => navigate(`/headadmin/host/edit/${ev.id}`)}
                            title="Edit Event"
                          >
                            <Edit size={15} />
                          </button>
                          <button
                            className="ha-action-btn"
                            style={{ padding: 6, background: isClosed ? "rgba(34,197,94,0.1)" : "rgba(239,68,68,0.1)", color: isClosed ? "#16A34A" : "#DC2626", border: "none" }}
                            onClick={() => handleToggleRegistration(ev)}
                            disabled={actionLoadingId === ev.id}
                            title={isClosed ? "Reopen Registration" : "Close Registration"}
                          >
                            {isClosed ? <Unlock size={15} /> : <Lock size={15} />}
                          </button>
                          <button
                            className="ha-action-btn"
                            style={{ padding: 6, background: "rgba(239,68,68,0.1)", color: "#DC2626", border: "none" }}
                            onClick={() => handleDeleteEvent(ev)}
                            disabled={actionLoadingId === ev.id}
                            title="Delete Event"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            /* Grid View: Rich HostEventManagementCard cards matching Admin / Host capabilities */
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: 24, padding: 20 }}>
              {filteredEvents.map(ev => (
                <HostEventManagementCard
                  key={ev.id}
                  event={ev}
                  onShare={(event, mode) => setShareModal({ isOpen: true, event, mode })}
                  onAnnounce={(event) => setAnnounceModal({ isOpen: true, eventId: event.id, title: event.title || event.name })}
                  onDelete={(id, title) => handleDeleteEvent(ev)}
                  onExportStats={(id, title) => handleExportStats(id, title)}
                />
              ))}
            </div>
          )}
        </div>
      </main>

      {/* ══ DELETE CONFIRMATION MODAL (PORTAL) ══ */}
      {deleteModalEvent && createPortal(
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(26, 14, 8, 0.70)',
          backdropFilter: 'blur(8px)',
          WebkitBackdropFilter: 'blur(8px)',
          zIndex: 999999,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          padding: '20px'
        }}>
          <div style={{
            background: '#FDF9F4',
            borderRadius: '24px',
            border: '1.5px solid rgba(220, 38, 38, 0.25)',
            padding: '32px',
            width: '100%',
            maxWidth: '480px',
            boxShadow: '0 25px 60px rgba(44, 24, 16, 0.35)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            textAlign: 'center',
            position: 'relative'
          }}>
            {/* Close Icon */}
            <button
              onClick={() => setDeleteModalEvent(null)}
              disabled={actionLoadingId === deleteModalEvent.id}
              style={{
                position: 'absolute', top: '20px', right: '20px',
                background: 'rgba(0,0,0,0.05)', border: 'none',
                borderRadius: '50%', width: '36px', height: '36px',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                cursor: 'pointer', color: '#8C7B72', transition: 'all 0.2s'
              }}
            >
              <X size={18} />
            </button>

            {/* Warning Icon Badge */}
            <div style={{
              width: '64px', height: '64px', borderRadius: '50%',
              background: 'rgba(239, 68, 68, 0.12)',
              border: '2px solid rgba(239, 68, 68, 0.25)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              marginBottom: '20px'
            }}>
              <Trash2 size={30} color="#DC2626" />
            </div>

            <h3 style={{ margin: '0 0 8px 0', fontSize: '22px', fontWeight: '800', color: '#2C1B12' }}>
              Delete Event Confirmation
            </h3>
            <p style={{ margin: '0 0 20px 0', fontSize: '14px', color: '#8C7B72', lineHeight: '1.5' }}>
              Are you sure you want to permanently delete this event? This action cannot be reversed.
            </p>

            {/* Event Preview Info Box */}
            <div style={{
              width: '100%',
              background: 'rgba(142, 89, 69, 0.06)',
              border: '1px solid rgba(142, 89, 69, 0.15)',
              borderRadius: '16px',
              padding: '16px',
              marginBottom: '20px',
              textAlign: 'left',
              display: 'flex',
              alignItems: 'center',
              gap: '12px'
            }}>
              {deleteModalEvent.posterUrl ? (
                <img src={deleteModalEvent.posterUrl} alt="" style={{ width: 48, height: 48, borderRadius: 10, objectFit: 'cover' }} />
              ) : (
                <div style={{ width: 48, height: 48, borderRadius: 10, background: 'rgba(142,89,69,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#8E5945' }}>
                  <Calendar size={22} />
                </div>
              )}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: '800', fontSize: '14px', color: '#2C1B12', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {deleteModalEvent.title || deleteModalEvent.name || 'Untitled Event'}
                </div>
                <div style={{ fontSize: '12px', color: '#8C7B72', marginTop: '2px' }}>
                  {formatEventDate(deleteModalEvent)} • {deleteModalEvent.organizer || deleteModalEvent.institute || 'Global'}
                </div>
              </div>
            </div>

            {/* Alert Box */}
            <div style={{
              width: '100%',
              background: 'rgba(239, 68, 68, 0.08)',
              border: '1px solid rgba(239, 68, 68, 0.2)',
              borderRadius: '12px',
              padding: '12px 14px',
              marginBottom: '24px',
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              textAlign: 'left',
              color: '#B91C1C',
              fontSize: '12.5px',
              lineHeight: '1.4'
            }}>
              <AlertTriangle size={18} style={{ flexShrink: 0, color: '#DC2626' }} />
              <span>This will permanently delete the event record and all associated data.</span>
            </div>

            {/* Action Buttons */}
            <div style={{ display: 'flex', gap: '12px', width: '100%' }}>
              <button
                type="button"
                onClick={() => setDeleteModalEvent(null)}
                disabled={actionLoadingId === deleteModalEvent.id}
                style={{
                  flex: 1,
                  padding: '12px 20px',
                  borderRadius: '12px',
                  border: '1.5px solid rgba(139, 90, 43, 0.25)',
                  background: 'transparent',
                  color: '#4E3E34',
                  fontSize: '14px',
                  fontWeight: '700',
                  cursor: 'pointer',
                  transition: 'all 0.2s'
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDeleteEvent}
                disabled={actionLoadingId === deleteModalEvent.id}
                style={{
                  flex: 1,
                  padding: '12px 20px',
                  borderRadius: '12px',
                  border: 'none',
                  background: '#DC2626',
                  color: '#FFFFFF',
                  fontSize: '14px',
                  fontWeight: '700',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  boxShadow: '0 4px 14px rgba(220, 38, 38, 0.3)',
                  transition: 'all 0.2s',
                  opacity: actionLoadingId === deleteModalEvent.id ? 0.7 : 1
                }}
              >
                <Trash2 size={16} />
                {actionLoadingId === deleteModalEvent.id ? 'Deleting...' : 'Delete Event'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Share & QR Modal */}
      <ShareModal
        isOpen={shareModal.isOpen}
        onClose={() => setShareModal({ ...shareModal, isOpen: false })}
        event={shareModal.event}
        mode={shareModal.mode}
      />

      {/* Broadcast Announcement Modal */}
      <EliteBroadcaster
        isOpen={announceModal.isOpen}
        onClose={() => setAnnounceModal({ ...announceModal, isOpen: false })}
        eventId={announceModal.eventId}
        eventTitle={announceModal.title}
      />
    </div>
  );
}
