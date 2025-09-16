// src/components/Nav.jsx
import Link from "next/link";

export default function Nav() {
  return (
    <header className="header">
      <div className="container navbar">
        <a className="brand" href="/">
          <span className="logo" aria-hidden>
            CL
          </span>
          <div>
            <div style={{lineHeight:1}}>CognitionLab</div>
            <div style={{fontSize:12, color:"var(--muted)", marginTop:2}}>Cognitive insights for educators</div>
          </div>
        </a>

        <nav className="nav-links" role="navigation" aria-label="Main">
          <Link className="nav-link" href="/">Home</Link>
          <Link className="nav-link" href="/charts">Analytics</Link>
        </nav>
      </div>
    </header>
  );
}
