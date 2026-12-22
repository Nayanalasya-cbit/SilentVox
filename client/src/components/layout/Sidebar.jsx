import { useEffect, useState } from "react";
import { NavLink } from "react-router-dom";
import Icon from "../ui/Icon";
import Avatar from "../ui/Avatar";
import { useAuth } from "../../context/AuthContext";
import { userApi } from "../../api/services";

const MAIN = [
  { to: "/", label: "Home", icon: "home", end: true },
  { to: "/subscriptions", label: "Subscriptions", icon: "subscriptions", auth: true },
];
const YOU = [
  { to: "/liked", label: "Liked videos", icon: "liked" },
  { to: "/studio", label: "My videos", icon: "studio" },
  { to: "/upload", label: "Upload", icon: "upload" },
];

export default function Sidebar({ open, onNavigate }) {
  const { user } = useAuth();
  const [channels, setChannels] = useState([]);

  useEffect(() => {
    if (!user) {
      setChannels([]);
      return;
    }
    userApi.subscriptions().then(setChannels).catch(() => setChannels([]));
  }, [user]);

  const link = ({ to, label, icon, end }) => (
    <NavLink key={to} to={to} end={end} className="side-link" onClick={onNavigate}>
      <Icon name={icon} />
      <span>{label}</span>
    </NavLink>
  );

  return (
    <aside className={`sidebar${open ? " sidebar--open" : ""}`} aria-label="Main navigation">
      <nav>
        {MAIN.filter((l) => !l.auth || user).map(link)}
        {user ? (
          <>
            <h2 className="sidebar__heading">You</h2>
            {YOU.map(link)}
            {channels.length > 0 && (
              <>
                <h2 className="sidebar__heading">Subscriptions</h2>
                {channels.slice(0, 8).map((c) => (
                  <NavLink key={c._id} to={`/channel/${c._id}`} className="side-link" onClick={onNavigate}>
                    <Avatar name={c.name} size={24} />
                    <span>{c.name}</span>
                  </NavLink>
                ))}
              </>
            )}
          </>
        ) : (
          <p className="sidebar__note">Sign in to like videos, comment, and subscribe to creators.</p>
        )}
      </nav>
    </aside>
  );
}
