import { useEffect, useState } from "react";

export default function useDevice() {
  const [device, setDevice] = useState("desktop");

  useEffect(() => {
    const mobileQuery = window.matchMedia("(max-width: 600px)");
    const tabletQuery = window.matchMedia("(max-width: 1024px)");

    const check = () => {
      if (mobileQuery.matches) setDevice("mobile");
      else if (tabletQuery.matches) setDevice("tablet");
      else setDevice("desktop");
    };

    check(); // Initial check

    // Modern event listeners for media queries
    mobileQuery.addEventListener("change", check);
    tabletQuery.addEventListener("change", check);

    return () => {
      mobileQuery.removeEventListener("change", check);
      tabletQuery.removeEventListener("change", check);
    };
  }, []);

  return device;
}