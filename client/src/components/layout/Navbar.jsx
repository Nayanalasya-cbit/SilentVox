import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import Icon from "../ui/Icon";
import Avatar from "../ui/Avatar";
import Logo from "./Logo";
import { useAuth } from "../../context/AuthContext";

function UserMenu({ user, onLogout }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  return (
    <div className="user-menu" ref={ref}>
      <button className="user-menu__trigger" onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Account menu">
        <Avatar name={user.name} size={34} />
      </button>
      {open && (
        <div className="user-menu__panel" role="menu">
          <div className="user-menu__who">
            <strong>{user.name}</strong>
            <span>{user.email}</span>
          </div>
          <Link role="menuitem" to={`/channel/${user._id}`} onClick={() => setOpen(false)}>
            <Icon name="user" size={20} /> Your channel
          </Link>
          <Link role="menuitem" to="/studio" onClick={() => setOpen(false)}>
            <Icon name="studio" size={20} /> My videos
          </Link>
          <button role="menuitem" onClick={onLogout}>
            <Icon name="logout" size={20} /> Sign out
          </button>
        </div>
      )}
    </div>
  );
}

export default function Navbar({ onToggleSidebar, theme, onToggleTheme }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const [query, setQuery] = useState(params.get("q") || "");
  const [searchOpen, setSearchOpen] = useState(false); // mobile: search takes over the bar

  // Keep the box in sync when the URL changes (back button, new search).
  useEffect(() => {
    setQuery(location.pathname === "/search" ? params.get("q") || "" : "");
  }, [location.pathname, params]);

  const submit = (e) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    setSearchOpen(false);
    navigate(`/search?q=${encodeURIComponent(q)}`);
  };

  return (
    <header className={`navbar${searchOpen ? " navbar--searching" : ""}`}>
      <div className="navbar__start">
        <button className="icon-btn" onClick={onToggleSidebar} aria-label="Toggle menu">
          <Icon name="menu" />
        </button>
        <Logo />
      </div>

      <form className="search" onSubmit={submit} role="search">
        {searchOpen && (
          <button type="button" className="icon-btn search__back" onClick={() => setSearchOpen(false)} aria-label="Close search">
            <Icon name="back" />
          </button>
        )}
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search videos"
          aria-label="Search videos"
          maxLength={100}
        />
        <button className="search__btn" aria-label="Search">
          <Icon name="search" size={20} />
        </button>
      </form>

      <div className="navbar__end">
        <button className="icon-btn navbar__search-toggle" onClick={() => setSearchOpen(true)} aria-label="Search">
          <Icon name="search" />
        </button>
        <button className="icon-btn" onClick={onToggleTheme} aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}>
          <Icon name={theme === "dark" ? "sun" : "moon"} />
        </button>
        {user ? (
          <>
            <Link to="/upload" className="btn btn--primary btn--sm navbar__upload">
              <Icon name="upload" size={18} />
              <span>Upload</span>
            </Link>
            <UserMenu
              user={user}
              onLogout={() => {
                logout();
                navigate("/");
              }}
            />
          </>
        ) : (
          <Link to="/login" state={{ from: location.pathname }} className="btn btn--ghost btn--sm">
            Sign in
          </Link>
        )}
      </div>
    </header>
  );
}
