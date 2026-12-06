import logo from "../logo.svg";

export function Logo({ className }: { readonly className: string }) {
  return (
    <div className={`flex items-center gap-[0.35em] font-bold uppercase italic ${className}`}>
      <img src={logo} alt="" className="h-[0.6em] [image-rendering:pixelated]" />
      Finscope
    </div>
  );
}
