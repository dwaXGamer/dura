"use client";

import { useState } from "react";
import { Icon } from "./Icon";

export function Gallery({ images, title }: { images: string[]; title: string }) {
  const [i, setI] = useState(0);
  const src = images[i];
  return (
    <div className="gallery">
      <div className="main">
        {src ? <img src={src} alt={title} width={1000} height={750} fetchPriority="high" /> : <div className="noimg"><Icon name="image" /></div>}
      </div>
      {images.length > 1 && (
        <div className="thumbs">
          {images.map((s, n) => (
            <button key={s} type="button" className={n === i ? "on" : undefined} onClick={() => setI(n)} aria-label={`Photo ${n + 1}`} aria-pressed={n === i}>
              <img src={s} alt="" width={76} height={64} loading="lazy" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
