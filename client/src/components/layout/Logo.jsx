import { Link } from "react-router-dom";

// The wordmark is set like a subtitle caption: a nod to the name
// (a silent voice speaks through captions).
export default function Logo() {
  return (
    <Link to="/" className="logo" aria-label="SilentVox home">
      <span className="logo__caption">SilentVox</span>
    </Link>
  );
}
