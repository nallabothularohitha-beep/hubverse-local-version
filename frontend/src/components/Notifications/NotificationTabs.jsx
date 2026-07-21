const NotificationTabs = ({ tabs, activeTab, setActiveTab }) => {
  return (
    <div className="notifications-tabs">
      {tabs.map(tab => (
        <button 
          key={tab} 
          className={`notif-tab ${activeTab === tab ? "active" : ""}`}
          onClick={() => setActiveTab(tab)}
        >
          {tab}
        </button>
      ))}
    </div>
  );
};

export default NotificationTabs;
