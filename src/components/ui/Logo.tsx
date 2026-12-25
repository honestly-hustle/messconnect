export default function Logo({ className = '' }: { className?: string }) {
  return (
    <span className={`flex items-center gap-2.5 font-display text-lg font-bold tracking-tight ${className}`}>
      <img src="/icon.svg" alt="" className="h-8 w-8 rounded-lg" />
      {/* The narrowest phones need the room for the header buttons. */}
      <span className="max-[359px]:sr-only">MessConnect</span>
    </span>
  );
}
