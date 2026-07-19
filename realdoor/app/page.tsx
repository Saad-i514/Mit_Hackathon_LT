export default function Home() {
  return (
    <main style={{ padding: '3rem', maxWidth: 720 }}>
      <h1 style={{ fontSize: '2rem', fontWeight: 700 }}>RealDoor</h1>
      <p style={{ color: 'var(--color-rule)', marginTop: '0.5rem' }}>
        Application-Readiness Copilot · LIHTC (Section 42) · FY2026 MTSP, eff. 2026-05-01
      </p>
      <p style={{ marginTop: '1.5rem' }}>
        The AI extracts, explains, retrieves, calculates, and prepares. The renter confirms. A
        qualified human decides.
      </p>
      <a href="/profile" style={{ display: 'inline-block', marginTop: '1.5rem', background: 'var(--color-paper)', color: 'var(--color-ink)', fontWeight: 600, padding: '0.6rem 1.2rem', borderRadius: 6, textDecoration: 'none' }}>
        Start · Profile
      </a>
    </main>
  );
}
