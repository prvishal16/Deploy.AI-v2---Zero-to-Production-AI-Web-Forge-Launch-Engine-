import { useEffect, useState } from "react";
import "./FeatureReveal.css";

const POINTS = [
  ["AI-powered generation", "Describe your idea — a portfolio, a menu, a landing page, an online store — and Deploy.AI writes and previews a complete production-ready website in seconds."],
  ["Fully responsive", "Every generated website is mobile-first and looks pixel-perfect on all screen sizes. Check desktop, tablet and mobile previews before you publish."],
  ["Production ready", "From prompt to live website in seconds. Clean, optimized code ready to ship — publish on a link you can share, or refine it with AI or by hand in the editor."],
];

// Timings in seconds. Each point runs: line, heading (word by word), then the whole paragraph.
const LINE = 0.4;
const WORD_GAP = 0.3;
const WORD_FADE = 0.6;
const BODY = 1.5;
const WAIT_AFTER_LOAD_MS = 600;

const delay = (seconds) => ({ animationDelay: `${seconds.toFixed(2)}s` });

// Works out when each part of each point starts, so they play one after another.
const TIMELINE = POINTS.reduce((list, [title, body]) => {
  const start = list.length ? list[list.length - 1].end : 0;
  const words = title.split(" ");
  const headingAt = start + LINE;
  const bodyAt = headingAt + (words.length - 1) * WORD_GAP + WORD_FADE;
  return [...list, { title, body, words, start, headingAt, bodyAt, end: bodyAt + BODY }];
}, []);

// Turns true shortly after the whole page (images, styles, fonts) has loaded.
function useStartAfterLoad() {
  const [started, setStarted] = useState(false);

  useEffect(() => {
    let timer;
    let cancelled = false;
    const start = async () => {
      await document.fonts?.ready;
      if (!cancelled) timer = setTimeout(() => setStarted(true), WAIT_AFTER_LOAD_MS);
    };

    if (document.readyState === "complete") start();
    else window.addEventListener("load", start, { once: true });

    return () => {
      cancelled = true;
      clearTimeout(timer);
      window.removeEventListener("load", start);
    };
  }, []);

  return started;
}

export default function FeatureReveal() {
  const started = useStartAfterLoad();

  return (
    <ul className={`space-y-5 ${started ? "fr-go" : ""}`}>
      {TIMELINE.map(({ title, body, words, start, headingAt, bodyAt }) => (
        <li key={title} className="relative pl-4">
          <span aria-hidden="true" className="fr-line absolute inset-y-0 left-0 w-0.5 bg-cobalt" style={delay(start)} />
          <h2 className="text-base font-extrabold text-navy">
            {words.map((word, w) => (
              <span key={w}>
                <span className="fr-word" style={delay(headingAt + w * WORD_GAP)}>{word}</span>{" "}
              </span>
            ))}
          </h2>
          <p className="fr-body mt-1 max-w-[55ch] text-sm leading-relaxed text-navy/70" style={delay(bodyAt)}>
            {body}
          </p>
        </li>
      ))}
    </ul>
  );
}
