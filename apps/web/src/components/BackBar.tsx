import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";

import { CartoucheEnd } from "./Cartouche";

import "./cartouche.css";
import "./back-bar.css";

/** How far down the page before the bar shows the page's name. */
const NAME_AFTER = 120;

/** A back link that stays at the top while the page scrolls. Once the
 *  page's own heading has gone, the bar shows `title` beside it; with
 *  `titleAlways`, for a page whose heading isn't its name, it shows it from
 *  the start. */
export default function BackBar({
  to,
  children,
  title,
  titleAlways = false,
  titleSpoken = false,
}: {
  to: string;
  children: ReactNode;
  title?: string;
  titleAlways?: boolean;
  /** Let screen readers hear the name, for when no heading on the page says it. */
  titleSpoken?: boolean;
}) {
  const [scrolled, setScrolled] = useState(false);
  const [moved, setMoved] = useState(false);

  useEffect(() => {
    const update = () => {
      setMoved(window.scrollY > 0);
      setScrolled(window.scrollY > NAME_AFTER);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  const classes = ["back-bar"];
  if (moved) {
    classes.push("is-moved");
  }
  if (scrolled) {
    classes.push("is-scrolled");
  }
  if (titleAlways) {
    classes.push("title-always");
  }

  return (
    <div className={classes.join(" ")}>
      <Link to={to} className="cartouche is-second back-pill">
        <CartoucheEnd />
        <span className="cartouche-text">
          <span>
            <span aria-hidden="true">← </span>
            {children}
          </span>
        </span>
        <CartoucheEnd />
      </Link>
      {title ? (
        <span className="back-bar-title" aria-hidden={!titleSpoken}>
          {title}
        </span>
      ) : null}
    </div>
  );
}
