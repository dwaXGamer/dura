export function Pager({ page, pages, href }: { page: number; pages: number; href: (p: number) => string }) {
  if (pages <= 1) return null;
  return (
    <nav className="pager" aria-label="Pages">
      {page > 1 ? <a className="btn ghost sm" href={href(page - 1)} rel="prev">Previous</a> : <span />}
      <span className="small muted">Page {page} of {pages}</span>
      {page < pages ? <a className="btn ghost sm" href={href(page + 1)} rel="next">Next</a> : <span />}
    </nav>
  );
}
