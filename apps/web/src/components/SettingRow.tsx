import type { ReactNode } from "react";
import { Link } from "react-router-dom";

import { ChevronIcon } from "./Adire";

import "./setting-row.css";

/** One line of a short list: it opens a page, or holds its own control. */
export function SettingRow({
  icon,
  title,
  note,
  to,
  href,
  children,
}: {
  icon: ReactNode;
  title: ReactNode;
  note?: ReactNode;
  to?: string;
  href?: string;
  children?: ReactNode;
}) {
  const body = (
    <>
      <span className="set-icon">{icon}</span>
      <span className="set-text">
        <span className="set-title">{title}</span>
        {note && <span className="set-note">{note}</span>}
      </span>
    </>
  );
  if (to) {
    return (
      <Link to={to} className="set-row set-link">
        {body}
        <ChevronIcon />
      </Link>
    );
  }
  if (href) {
    return (
      <a href={href} className="set-row set-link">
        {body}
        <ChevronIcon />
      </a>
    );
  }
  return (
    <div className="set-row">
      {body}
      {children}
    </div>
  );
}
