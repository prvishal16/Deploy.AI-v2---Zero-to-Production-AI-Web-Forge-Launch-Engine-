import { Link } from "react-router-dom";

const base =
  "inline-flex items-center justify-center gap-2 border-2 text-center font-bold leading-tight transition-[transform,background-color,color,box-shadow] duration-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt disabled:pointer-events-none disabled:translate-x-0 disabled:translate-y-0 disabled:opacity-50 disabled:shadow-none aria-disabled:pointer-events-none aria-disabled:opacity-50 aria-disabled:shadow-none";

const VARIANTS = {
  primary:
    "border-navy bg-cobalt text-white shadow-block hover:bg-cobalt-deep active:translate-x-0.5 active:translate-y-0.5 active:shadow-none",
  secondary:
    "border-navy bg-paper text-navy shadow-block-sm hover:bg-mist active:translate-x-0.5 active:translate-y-0.5 active:shadow-none",
  signal:
    "border-navy bg-signal text-navy shadow-block hover:bg-signal-deep active:translate-x-0.5 active:translate-y-0.5 active:shadow-none",
  inverse:
    "border-navy bg-navy text-white shadow-block hover:bg-cobalt active:translate-x-0.5 active:translate-y-0.5 active:shadow-none",
  ghost: "border-transparent bg-transparent text-navy hover:border-navy hover:bg-mist",
  danger:
    "border-navy bg-paper text-danger shadow-block-sm hover:bg-danger-soft active:translate-x-0.5 active:translate-y-0.5 active:shadow-none",
  dangerSolid:
    "border-navy bg-danger text-white shadow-block hover:bg-[#8f1c13] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none",
};

const SIZES = {
  sm: "px-2.5 py-1.5 text-xs",
  md: "px-4 py-2.5 text-sm",
  lg: "px-5 py-3 text-base",
};

export default function Button({
  variant = "primary",
  size = "md",
  className = "",
  to,
  href,
  type = "button",
  children,
  ...props
}) {
  const classes = `${base} ${VARIANTS[variant] || VARIANTS.primary} ${SIZES[size] || SIZES.md} ${className}`.trim();

  if (to) {
    return (
      <Link to={to} className={classes} {...props}>
        {children}
      </Link>
    );
  }
  if (href) {
    return (
      <a href={href} className={classes} {...props}>
        {children}
      </a>
    );
  }
  return (
    <button type={type} className={classes} {...props}>
      {children}
    </button>
  );
}
