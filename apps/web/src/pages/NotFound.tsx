import { useEffect } from "react";
import { Link } from "react-router-dom";

import ClothLead from "../components/ClothLead";

export default function NotFound() {
  useEffect(() => {
    document.title = "Not found | MindfulVerse";
  }, []);

  return (
    <div className="stack">
      <h1>This page isn’t here</h1>
      <ClothLead
        title="The Qur’an is always open"
        actions={
          <>
            <Link to="/read" className="btn cloth-btn">
              Read the Qur’an
            </Link>
            <Link to="/">Go home</Link>
          </>
        }
      >
        <p className="cloth-soft">
          The link you followed doesn’t lead anywhere.
        </p>
      </ClothLead>
    </div>
  );
}
