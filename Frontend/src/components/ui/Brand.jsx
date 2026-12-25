import { Link } from "react-router-dom";

export default function Brand({ to = "/", tone = "dark" }) {
  const light = tone === "light";
  return (
    <Link
      to={to}
      className={`inline-flex items-center gap-2 text-lg font-extrabold tracking-tight ${
        light ? "text-white" : "text-navy"
      }`}
    >
      <span
        className={`grid h-8 w-8 place-items-center border-2 text-base font-black ${
          light ? "border-white bg-signal text-navy" : "border-navy bg-signal text-navy"
        }`}
        aria-hidden="true"
      >
        D
      </span>
      <span>
        Deploy<span className={light ? "text-signal" : "text-cobalt"}>.AI</span>
      </span>
    </Link>
  );
}
