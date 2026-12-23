"use client";
import { useEffect, useRef, useState } from "react";
import ResumeView from "./ResumeView";

const PAGE_PX = 794; // A4 width, 210mm at 96 CSS px per inch (793.7)

// ResumeView shrunk to fit its container: `max` zoom on wide screens, smaller on narrow ones,
// so the whole page is always visible (a fixed zoom cut off the right half on laptops and phones).
export default function FitResume({ max, ...props }: { max: number } & Omit<React.ComponentProps<typeof ResumeView>, "zoom">) {
  const box = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(max);
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => { if (e.contentRect.width) setZoom(Math.min(max, e.contentRect.width / PAGE_PX)); });
    ro.observe(box.current!);
    return () => ro.disconnect();
  }, [max]);
  return <div ref={box}><ResumeView {...props} zoom={zoom} /></div>;
}
