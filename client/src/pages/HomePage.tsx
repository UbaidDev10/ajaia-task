import { useAuth } from "../lib/auth";
import "./HomePage.css";

function initials(name: string): string {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function HomePage() {
  const { user, logout } = useAuth();
  const firstName = user?.name.split(" ")[0] ?? "there";

  return (
    <div className="home">
      <header className="home-topbar">
        <p className="brand-mark">Ajaia Task</p>
        <div className="home-user">
          <span className="user-avatar" aria-hidden="true">
            {user ? initials(user.name) : "?"}
          </span>
          <div className="user-meta">
            <p className="user-name">{user?.name}</p>
            <p className="user-email">{user?.email}</p>
          </div>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => logout()}
          >
            Sign out
          </button>
        </div>
      </header>

      <section className="home-hero">
        <p className="eyebrow">Workspace</p>
        <h1>Hello, {firstName}</h1>
        <p className="lede">
          Your documents will live here — owned and shared in one quiet place.
        </p>
      </section>

      <section className="home-empty" aria-label="Documents">
        <div className="empty-glow" aria-hidden="true" />
        <h2>No documents yet</h2>
        <p>
          When document creation is ready, you will start new drafts and open
          shared files from this screen.
        </p>
      </section>
    </div>
  );
}
