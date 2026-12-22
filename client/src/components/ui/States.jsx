import { Link } from "react-router-dom";
import Icon from "./Icon";

export function Spinner({ label = "Loading" }) {
  return (
    <div className="spinner" role="status">
      <span className="spinner__ring" />
      <span className="sr-only">{label}</span>
    </div>
  );
}

// Shown when a list has nothing in it: says why, and what to do next.
export function EmptyState({ icon = "film", title, message, action }) {
  return (
    <div className="state">
      <Icon name={icon} size={40} className="state__icon" />
      <h2 className="state__title">{title}</h2>
      {message && <p className="state__message">{message}</p>}
      {action && (
        <Link to={action.to} className="btn btn--primary">
          {action.label}
        </Link>
      )}
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="state" role="alert">
      <Icon name="alert" size={40} className="state__icon state__icon--error" />
      <h2 className="state__title">Couldn't load this</h2>
      <p className="state__message">{message}</p>
      {onRetry && (
        <button className="btn btn--ghost" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}
