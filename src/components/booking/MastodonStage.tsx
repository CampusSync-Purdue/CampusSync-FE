import { useEffect, useRef } from "react";
import { createMastodonScene } from "./mastodonScene";

/*
 * The lazy boundary. Importing this module pulls in three.js, so it is only
 * ever reached through React.lazy in MastodonCelebration.
 */
function MastodonStage() {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;

    if (!host) {
      return;
    }

    const scene = createMastodonScene(host);

    return () => scene.dispose();
  }, []);

  return <div ref={hostRef} className="absolute inset-0" />;
}

export default MastodonStage;
