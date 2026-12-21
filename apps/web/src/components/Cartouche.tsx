import { Link } from "react-router-dom";

import "./cartouche.css";

/** One pointed end. The right one is the same, flipped. */
export function CartoucheEnd() {
  return (
    <svg
      className="cartouche-end"
      viewBox="0 0 32 54"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path
        className="cartouche-fill"
        d="M32 0H28Q19 0 18 9Q16 22 0 27Q16 32 18 45Q19 54 28 54H32Z"
      />
      <path
        className="cartouche-edge"
        d="M32 0.8H28Q19 0.8 18 9Q16 22 1 27Q16 32 18 45Q19 53.2 28 53.2H32"
        vectorEffect="non-scaling-stroke"
      />
      <path
        className="cartouche-line"
        d="M32 5.5H31Q24 5.5 23 12Q21 23 11 27Q21 31 23 42Q24 48.5 31 48.5H32"
      />
    </svg>
  );
}

/** The main action on a page: a link with `to`, else a button. `second` is
 *  the action beside it: the same shape as an outline. */
export default function Cartouche({
  children,
  to,
  download,
  label,
  second = false,
  disabled = false,
  onClick,
}: {
  children: string;
  to?: string;
  /** Saves the file at `to` under this name. */
  download?: string;
  /** For screen readers, when the words alone don't say enough. */
  label?: string;
  second?: boolean;
  disabled?: boolean;
  onClick?: () => void;
}) {
  const className = second ? "cartouche is-second" : "cartouche";
  const body = (
    <>
      <CartoucheEnd />
      <span className="cartouche-text">{children}</span>
      <CartoucheEnd />
    </>
  );
  if (to && download) {
    return (
      <a href={to} download={download} className={className} aria-label={label}>
        {body}
      </a>
    );
  }
  return to ? (
    <Link to={to} className={className} aria-label={label} onClick={onClick}>
      {body}
    </Link>
  ) : (
    <button
      type="button"
      className={className}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
    >
      {body}
    </button>
  );
}
