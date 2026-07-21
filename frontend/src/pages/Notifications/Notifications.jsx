import { useState, useEffect, useMemo, useRef } from "react";

import "./Notifications.css";
import NotificationHeader from "../../components/Notifications/NotificationHeader";
import NotificationTabs from "../../components/Notifications/NotificationTabs";
import NotificationItem from "../../components/Notifications/NotificationItem";
import CardErrorBoundary from "../../components/Security/CardErrorBoundary";

import { useNotifications } from "../../context/NotificationContext";
import { db } from "../../config/firebase";
import { collection, query, orderBy, onSnapshot, where, getDocs } from "firebase/firestore";

function Notifications() {
    const { notifications, unreadCount, markAsRead, markAllRead } = useNotifications();
    const [activeTab, setActiveTab] = useState("All notifications");
    const [isClearing, setIsClearing] = useState(false);

    // Page-specific loading state is no longer needed as context handles it globally
    const loading = false; 

  const tabs = ["All notifications", "Unread"];

  const activeNotifs =
    activeTab === "Unread"
      ? notifications.filter(n => n.unread)
      : notifications;

  const groupedNotifs = useMemo(() => {
    const groups = {
      Today: [],
      Yesterday: [],
      Earlier: []
    };

    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const yesterdayStart = new Date(todayStart);
    yesterdayStart.setDate(yesterdayStart.getDate() - 1);

    activeNotifs.forEach((notif) => {
      const notifDate = new Date(notif.time);

      if (notifDate >= todayStart) {
        groups.Today.push(notif);
      } else if (notifDate >= yesterdayStart) {
        groups.Yesterday.push(notif);
      } else {
        groups.Earlier.push(notif);
      }
    });

    return groups;
  }, [activeNotifs]);

  const handleMarkRead = (id) => {
    localStorage.setItem(`notif_read_${id}`, "true");
    markAsRead(id);
  };

  const handleMarkAllRead = () => {
    setIsClearing(true);

    setTimeout(() => {
      notifications.forEach((notification) => {
        localStorage.setItem(`notif_read_${notification.id}`, "true");
      });
      markAllRead();
      setIsClearing(false);
    }, 400);
  };

  
  return (
    <div className="notifications-container">

  

      <div className="notifications-content">
        

        <NotificationHeader
          onMarkAllRead={handleMarkAllRead}
          unreadCount={unreadCount}
        />

        <NotificationTabs
          tabs={tabs}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
        />
        <div className={`notification-list ${isClearing ? "clearing" : ""}`}>
          {loading ? (
            <div className="notifications-loading">
              <div className="loader-dots">
                <span></span><span></span><span></span>
              </div>
              <p>Fetching your updates...</p>
            </div>
          ) : activeNotifs.length > 0 ? (
            Object.entries(groupedNotifs).map(([label, items]) =>
              items.length > 0 ? (
                <div key={label} className="notification-group">
                  <h2 className="notification-group-title">{label}</h2>
                  {items.map((notif) => (
                    <CardErrorBoundary key={notif.id} label={`notification-${notif.id}`}>
                      <NotificationItem
                        notif={notif}
                        onMarkRead={handleMarkRead}
                      />
                    </CardErrorBoundary>
                  ))}

                </div>
              ) : null
            )
          ) : (
            <div className="empty-state">
              <h3>All caught up </h3>
              <p>No new notifications right now.</p>
            </div>
          )}
        </div>

      </div>

    </div>
  );
}

export default Notifications;
