import { useEffect, useState } from "react";

export default function useDevice() {
  const [device, setDevice] = useState("desktop");

  useEffect(() => {
    const check = () => {
      if (window.innerWidth < 600) setDevice("mobile");
      else if (window.innerWidth < 1024) setDevice("tablet");
      else setDevice("desktop");
    };

    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  return device;
}