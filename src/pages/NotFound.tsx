import { Link } from "react-router";
import { useT } from "../i18n";

export default function NotFound() {
  const t = useT();
  return (
    <div className="page">
      <h1>{t.notFound.title}</h1>
      <Link to="/app/overview">{t.notFound.back}</Link>
    </div>
  );
}
