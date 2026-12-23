"use client";

// shortcut: browser print-to-PDF, page breaks depend on the browser; replace with the Railway PDF worker in Step 3.
export default function PrintButton({ className }: { className?: string }) {
  return <button className={className} onClick={() => window.print()}>Print / Save as PDF</button>;
}
