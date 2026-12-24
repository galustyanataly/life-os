import { Link } from "react-router-dom";
import { contourRegistry } from "../contour-registry";
export function Dashboard() {
  return (
    <div className="contour-grid">
      {contourRegistry.map((c) => (
        <Link className="contour-card" key={c.id} to={`/${c.slug}`}>
          <strong>
            {c.icon} {c.id}. {c.name}
          </strong>
          <span className="muted">{c.summary}</span>
        </Link>
      ))}
    </div>
  );
}
