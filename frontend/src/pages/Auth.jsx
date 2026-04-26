import { useState } from "react";

export default function Auth({ onLogin }) {
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");

  const handleSubmit = () => {
    if (!form.email || !form.password) { setError("Please fill all fields."); return; }
    if (mode === "signup" && !form.name) { setError("Please enter your name."); return; }

    // Demo auth — in production connect to real backend
    if (mode === "login") {
      const saved = localStorage.getItem("ct_account_" + form.email);
      if (!saved) { setError("Account not found. Sign up first."); return; }
      const account = JSON.parse(saved);
      if (account.password !== form.password) { setError("Incorrect password."); return; }
      onLogin({ id: form.email, name: account.name, email: form.email });
    } else {
      localStorage.setItem("ct_account_" + form.email, JSON.stringify({ name: form.name, password: form.password }));
      onLogin({ id: form.email, name: form.name, email: form.email });
    }
  };

  const set = (k) => (e) => { setForm((f) => ({ ...f, [k]: e.target.value })); setError(""); };

  return (
    <div className="auth-wrap">
      <div className="auth-bg" />
      <div className="auth-card">
        <div className="auth-logo">
          <div className="auth-brand">C²</div>
          <div className="auth-tagline">CARBON TWIN · DIGITAL EMISSIONS MODEL</div>
        </div>

        <div className="auth-title">{mode === "login" ? "Sign in to your Twin" : "Create your Carbon Twin"}</div>

        <div className="auth-fields">
          {mode === "signup" && (
            <div className="field">
              <label>Full Name</label>
              <input value={form.name} onChange={set("name")} placeholder="Arjun Sharma" />
            </div>
          )}
          <div className="field">
            <label>Email</label>
            <input type="email" value={form.email} onChange={set("email")} placeholder="you@example.com" />
          </div>
          <div className="field">
            <label>Password</label>
            <input type="password" value={form.password} onChange={set("password")} placeholder="••••••••"
              onKeyDown={(e) => e.key === "Enter" && handleSubmit()} />
          </div>
        </div>

        {error && <div style={{ color: "var(--red)", fontSize: 12, marginBottom: 12, fontFamily: "var(--font-mono)" }}>{error}</div>}

        <button className="btn btn-primary btn-lg w-full" onClick={handleSubmit}>
          {mode === "login" ? "→ Sign In" : "→ Create Twin"}
        </button>

        <div className="auth-toggle">
          {mode === "login" ? (
            <>No account? <button onClick={() => setMode("signup")}>Create Twin</button></>
          ) : (
            <>Have an account? <button onClick={() => setMode("login")}>Sign In</button></>
          )}
        </div>

        <div style={{ marginTop: 24, padding: "12px 16px", background: "var(--bg-elevated)", borderRadius: 6, fontSize: 11, color: "var(--text-muted)", fontFamily: "var(--font-mono)", lineHeight: 1.6 }}>
          <strong style={{ color: "var(--green-vivid)" }}>DEMO:</strong> Sign up with any email/password.<br />
          30 days of sample data pre-loaded.
        </div>
      </div>
    </div>
  );
}
