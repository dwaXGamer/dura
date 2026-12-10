import { SITE } from "@/lib/site";
import { Logo } from "./Header";

export function Footer() {
  return (
    <footer className="foot">
      <div className="weave" />
      <div className="wrap">
        <div className="cols">
          <div className="foot-brand">
            <Logo light />
            <p className="greet">Mhoro. Sawubona. Welcome.</p>
            <p>{SITE.description}</p>
          </div>
          <div>
            <h4>Explore</h4>
            <ul>
              <li><a href="/market">All products</a></li>
              <li><a href="/market?cat=fresh-produce">Fresh produce</a></li>
              <li><a href="/market?cat=livestock">Livestock</a></li>
              <li><a href="/market?cat=inputs">Farm inputs</a></li>
            </ul>
          </div>
          <div>
            <h4>Sell</h4>
            <ul>
              <li><a href="/sell/join">Open a shop</a></li>
              <li><a href="/sell">My shop</a></li>
              <li><a href="/how-it-works">How it works</a></li>
            </ul>
          </div>
          <div>
            <h4>Help</h4>
            <ul>
              <li><a href="/how-it-works#safety">Buying safely</a></li>
              <li><a href={`mailto:${SITE.support}`}>{SITE.support}</a></li>
            </ul>
          </div>
        </div>
        <div className="base">
          <span>© {new Date().getFullYear()} {SITE.long}</span>
          <span>Made in Zimbabwe for Zimbabwean agriculture</span>
        </div>
      </div>
    </footer>
  );
}
