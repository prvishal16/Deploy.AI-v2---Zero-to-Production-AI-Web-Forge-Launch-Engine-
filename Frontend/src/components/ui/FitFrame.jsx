import { useEffect, useRef, useState } from "react";

const DESKTOP_WIDTH = 900;

// Lays children out at desktop width and scales them down to fit, so a narrow
// preview pane (browser zoomed in) still shows the site's desktop navbar.
export default function FitFrame({ enabled, children }) {
  const ref = useRef(null);
  const [size, setSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setSize(entry.contentRect));
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  const scale = enabled && size.width > 0 && size.width < DESKTOP_WIDTH && window.innerWidth >= 768 ? size.width / DESKTOP_WIDTH : 1;
  const style = scale === 1
    ? { width: "100%", height: "100%" }
    : { width: DESKTOP_WIDTH, height: size.height / scale, transform: `scale(${scale})`, transformOrigin: "top left" };

  return (
    <div ref={ref} className="h-full w-full overflow-hidden">
      <div style={style}>{children}</div>
    </div>
  );
}
