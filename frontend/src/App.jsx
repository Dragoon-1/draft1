import { useState, useEffect } from "react";
import Dashboard from "./pages/Dashboard";
import ActivityForm from "./pages/ActivityForm";
import Predictions from "./pages/Predictions";
import Recommendations from "./pages/Recommendations";
import Simulation from "./pages/Simulation";
import Auth from "./pages/Auth";
import { AuthContext } from "./utils/AuthContext";
import "./styles.css";

export default function App() {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem("ct_user");
    return saved ? JSON.parse(saved) : null;
  });
  const [activePage, setActivePage] = useState("dashboard");

  useEffect(() => {
    if (user) localStorage.setItem("ct_user", JSON.stringify(user));
    else localStorage.removeItem("ct_user");
  }, [user]);

  if (!user) return <Auth onLogin={setUser} />;

  const pages = {
    dashboard: <Dashboard user={user} />,
    activity: <ActivityForm user={user} />,
    predictions: <Predictions user={user} />,
    recommendations: <Recommendations user={user} />,
    simulation: <Simulation user={user} />,
  };

  const navItems = [
    { id: "dashboard", icon: "◈", label: "Twin Overview" },
    { id: "activity", icon: "⊕", label: "Log Activity" },
    { id: "predictions", icon: "◎", label: "Predictions" },
    { id: "simulation", icon: "⟳", label: "What-If" },
    { id: "recommendations", icon: "◆", label: "Actions" },
  ];

  return (
    <AuthContext.Provider value={{ user, setUser }}>
      <div className="app-shell">
        <aside className="sidebar">
          <div className="sidebar-brand">
            <div className="brand-icon">C²</div>
            <div className="brand-text">
              <span className="brand-name">Carbon Twin</span>
              <span className="brand-sub">Digital Emissions Model</span>
            </div>
          </div>
          <nav className="sidebar-nav">
            {navItems.map((item) => (
              <button
                key={item.id}
                className={`nav-item ${activePage === item.id ? "active" : ""}`}
                onClick={() => setActivePage(item.id)}
              >
                <span className="nav-icon">{item.icon}</span>
                <span className="nav-label">{item.label}</span>
                {activePage === item.id && <span className="nav-indicator" />}
              </button>
            ))}
          </nav>
          <div className="sidebar-footer">
            <div className="user-chip">
              <div className="user-avatar">{user.name?.[0]?.toUpperCase()}</div>
              <span className="user-name">{user.name}</span>
            </div>
            <button className="logout-btn" onClick={() => setUser(null)}>⏻</button>
          </div>
        </aside>
        <main className="main-content">{pages[activePage]}</main>
      </div>
    </AuthContext.Provider>
  );
}
