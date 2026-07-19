import JourneyNav from './JourneyNav';

export default function JourneyLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-slate-50">
      <JourneyNav />
      {children}
    </div>
  );
}
