export function Logo({ className }: { readonly className: string }) {
  return (
    <div className={`flex items-center gap-2.5 font-bold uppercase italic ${className}`}>
      <svg
        viewBox="0 0 32 32"
        fill="none"
        stroke="currentColor"
        strokeWidth={3}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className="h-[1em] flex-none text-orange"
      >
        <path d="M4 23H9.5C11.5 15.5 15.5 9.5 22.5 8C20.3 12.5 20.6 18 23 23H28" />
      </svg>
      Finscope
    </div>
  );
}
