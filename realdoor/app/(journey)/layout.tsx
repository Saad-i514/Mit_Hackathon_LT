import Sidebar from './Sidebar';
import TopBar from './TopBar';

export default function JourneyLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen bg-paper">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar />
        <main className="flex-1">{children}</main>
        <footer className="border-t border-sand-200 px-6 py-4 text-xs text-sand-600">
          RealDoor extracts, explains, calculates, and prepares. The renter confirms. A qualified human decides —
          RealDoor never approves, denies, scores, or ranks. · Synthetic data only.
        </footer>
      </div>
    </div>
  );
}
