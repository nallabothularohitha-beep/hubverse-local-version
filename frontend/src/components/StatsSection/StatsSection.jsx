import { useEffect, useRef, useState } from "react";
import "./StatsSection.css";

function CountUpStat({ end, suffix = "", label, duration = 1400, start }) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!start) return;

    let startTime = null;
    let animationFrame;

    const animate = (timestamp) => {
      if (!startTime) startTime = timestamp;

      const progress = Math.min((timestamp - startTime) / duration, 1);
      const current = Math.floor(progress * end);

      setCount(current);

      if (progress < 1) {
        animationFrame = requestAnimationFrame(animate);
      } else {
        setCount(end);
      }
    };

    animationFrame = requestAnimationFrame(animate);

    return () => cancelAnimationFrame(animationFrame);
  }, [start, end, duration]);

  return (
    <div className="stat">
      <h2>
        {count}
        {suffix}
      </h2>
      <span>{label}</span>
    </div>
  );
}

export default function StatsSection() {
  const sectionRef = useRef(null);
  const [startCount, setStartCount] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setStartCount(true);
          observer.disconnect();
        }
      },
      { threshold: 0.35 }
    );

    if (sectionRef.current) {
      observer.observe(sectionRef.current);
    }

    return () => observer.disconnect();
  }, []);

  return (
    <section className="stats-section" ref={sectionRef}>
      <p className="stats-desc">
        Built to connect students with meaningful opportunities.
        <br />
        Designed to make campus experiences more accessible and impactful.
      </p>

      <div className="stats-grid">
        <CountUpStat end={150} suffix="+" label="EVENTS HOSTED" start={startCount} />
        <CountUpStat end={25} suffix="k+" label="HAPPY ATTENDEES" start={startCount} />
        <CountUpStat end={40} suffix="+" label="ACTIVE SOCIETIES" start={startCount} />
        <CountUpStat end={94} suffix="%" label="CAMPUS REACH" start={startCount} />
      </div>
    </section>
  );
}