import { Link } from "react-router-dom";
import { contourRegistry } from "../contour-registry";

export function Dashboard() {
  return (
    <nav aria-label="Контуры" className="contour-list">
      {contourRegistry.map((c) => (
        <Link className="contour-item" key={c.id} to={`/${c.slug}`}>
          <span aria-hidden="true">{c.icon}</span>
          <span className="contour-num">{c.id}</span>
          <span>{c.name}</span>
        </Link>
      ))}
    </nav>
  );
}
