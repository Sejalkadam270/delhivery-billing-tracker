import { useEffect, useState } from "react";

/** True on tablet and phone widths, where the table is shown as cards. */
export function useCompact(query = "(max-width: 1023px)") {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const update = () => setMatches(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, [query]);
  return matches;
}
