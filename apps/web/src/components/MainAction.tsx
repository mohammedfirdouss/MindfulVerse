import { useRef } from "react";

import Cartouche from "./Cartouche";

import "./main-action.css";

/** A main button that can be switched off while it works. Without `onClick`
 *  it sends the form it is in. */
export default function MainAction({
  children,
  disabled = false,
  onClick,
}: {
  children: string;
  disabled?: boolean;
  onClick?: () => void;
}) {
  const submitRef = useRef<HTMLButtonElement>(null);
  return (
    <fieldset className="main-action" role="presentation" disabled={disabled}>
      {!onClick && (
        // Also what lets the Enter key send the form.
        <button ref={submitRef} type="submit" hidden>
          {children}
        </button>
      )}
      <Cartouche onClick={onClick ?? (() => submitRef.current?.click())}>
        {children}
      </Cartouche>
    </fieldset>
  );
}
