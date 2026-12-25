export default function Footer({ compact = false } = {}) {
  return (
    <footer className={`border-t-2 border-navy bg-paper mt-auto ${compact ? "py-3" : "py-10 sm:py-12"}`}>
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <p className={`text-xs ${compact ? "text-navy/50" : "text-navy/60"}`}>
            © 2026 prvishal16. All rights reserved.
          </p>
          <a
            href="https://github.com/prvishal16"
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-bold text-cobalt underline underline-offset-2 hover:text-cobalt-deep"
          >
            prvishal16 on GitHub
          </a>
        </div>
      </div>
    </footer>
  );
}
