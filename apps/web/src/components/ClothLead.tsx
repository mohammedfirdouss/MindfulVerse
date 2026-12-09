import type { ReactNode } from "react";

import { ClothMark } from "./Adire";

import "./cloth-lead.css";

/** Opens a page that has little to show yet: what it is for, on dyed cloth,
 *  and the way to begin. */
export default function ClothLead({
  title,
  mark,
  children,
  actions,
}: {
  title: string;
  /** The app's own mark unless given. */
  mark?: ReactNode;
  children?: ReactNode;
  actions: ReactNode;
}) {
  return (
    <section className="cloth cloth-lead">
      {mark ?? <ClothMark />}
      <div className="cloth-lead-body">
        <h2>{title}</h2>
        {children}
        <div className="cloth-lead-actions">{actions}</div>
      </div>
    </section>
  );
}
