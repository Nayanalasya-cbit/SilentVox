import { useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Navbar from "./Navbar";
import Sidebar from "./Sidebar";
import useTheme from "../../hooks/useTheme";

const isSmallScreen = () => window.matchMedia("(max-width: 1023px)").matches;

export default function Layout() {
  const [theme, toggleTheme] = useTheme();
  // Desktop: sidebar open by default. Tablet/mobile: it's a drawer, closed by default.
  const [sidebarOpen, setSidebarOpen] = useState(() => !isSmallScreen());
  const location = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  const closeOnMobile = () => isSmallScreen() && setSidebarOpen(false);

  return (
    <div className={`app${sidebarOpen ? " app--sidebar-open" : ""}`}>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <Navbar onToggleSidebar={() => setSidebarOpen((o) => !o)} theme={theme} onToggleTheme={toggleTheme} />
      <Sidebar open={sidebarOpen} onNavigate={closeOnMobile} />
      {sidebarOpen && <div className="sidebar-scrim" onClick={() => setSidebarOpen(false)} aria-hidden="true" />}
      <main id="main" className="main">
        <Outlet />
      </main>
    </div>
  );
}
