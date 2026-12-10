import { Empty } from "@/components/ProductCard";

export default function NotFound() {
  return <div className="wrap section"><Empty icon="search" title="We could not find that page"><p>It may have been moved or sold out.</p><a className="btn" href="/market">Go to the market</a></Empty></div>;
}
