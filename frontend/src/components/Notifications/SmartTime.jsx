import { useState, useEffect } from 'react';
import { formatRelativeTime } from '../../utils/dateUtils';

const SmartTime = ({ timestamp }) => {
  const [displayTime, setDisplayTime] = useState("");

  useEffect(() => {
    const updateTime = () => {
      setDisplayTime(formatRelativeTime(timestamp));
    };

    updateTime();
    const interval = setInterval(updateTime, 60000); // update every minute
    return () => clearInterval(interval);
  }, [timestamp]);

  return <span className="notif-time">{displayTime}</span>;
};

export default SmartTime;
