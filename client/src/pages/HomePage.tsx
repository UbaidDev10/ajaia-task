import { useAuth } from "../lib/auth";
import "./HomePage.css";

export function HomePage() {
  const { user, logout } = useAuth();

  return (
    <div className="home">
      <header className="home-header">
        <div>
          <p className="eyebrow">Ajaia Task</p>
          <h1>Documents</h1>
        </div>
        <div className="home-user">
          <div>
            <p className="user-name">{user?.name}</p>
            <p className="user-email">{user?.email}</p>
          </div>
          <button type="button" className="btn-secondary" onClick={() => logout()}>
            Sign out
          </button>
        </div>
      </header>

      <section className="home-panel">
        <h2>Your workspace</h2>
        <p>
          You are signed in. Your documents will show up here once the workspace
          list is connected.
        </p>
      </section>
    </div>
  );
}
