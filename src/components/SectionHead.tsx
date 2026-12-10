import { Icon } from "./Icon";

/** A serif heading with an optional italic accent word, a short line under it and a "View all" link. */
export function SectionHead({ title, accent, sub, more, moreHref, as: Tag = "h2" }: {
  title: string; accent?: string; sub?: React.ReactNode; more?: string; moreHref?: string; as?: "h1" | "h2";
}) {
  return (
    <div className="shead">
      <div className="shead-text">
        <Tag>{title}{accent && <> <em>{accent}</em></>}</Tag>
        {sub && <p className="shead-sub">{sub}</p>}
      </div>
      {more && moreHref && <a className="more" href={moreHref}>{more} <Icon name="arrow" /></a>}
    </div>
  );
}
