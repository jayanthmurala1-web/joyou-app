"use client";

// "Open in Overleaf" posts the .tex straight into a new Overleaf project (Overleaf's documented /docs?snip API).
export default function OverleafButtons({ tex, downloadHref, className }: { tex: string; downloadHref: string; className?: string }) {
  return (
    <>
      <a className={className} href={downloadHref}>Download .tex</a>
      <form action="https://www.overleaf.com/docs" method="post" target="_blank">
        <input type="hidden" name="snip" value={tex} />
        <input type="hidden" name="snip_name" value="resume.tex" />
        <button type="submit" className={className}>Open in Overleaf ↗</button>
      </form>
    </>
  );
}
