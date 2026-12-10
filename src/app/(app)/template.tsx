export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <div className="animate-panel-in h-full w-full">
      {children}
    </div>
  );
}
