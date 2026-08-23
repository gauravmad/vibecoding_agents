"use client";

import DarkVeil from "@/components/animated/dark-veil";

/**
 * The shader field, centred behind the hero.
 *
 * A client boundary around DarkVeil, which is a WebGL canvas and cannot render on the server.
 * app/page.tsx is a server component, so the boundary has to live somewhere — here, rather
 * than by marking the whole page client and shipping every section's markup as JS.
 *
 * The field is masked to an ellipse from the centre out. DarkVeil writes alpha 1, so without
 * a mask it is a rectangle with four hard edges; with one it reads as a light source sitting
 * behind the type. Same `tint` ramp as the workspace home, so the two surfaces are lit by the
 * same thing.
 */
export function VeilBackdrop() {
  return (
    <div aria-hidden className="lp-veil">
      <DarkVeil
        speed={0.26}
        driftSpeed={0.55}
        warpAmount={0.95}
        resolutionScale={0.55}
        tint={["#0a1740", "#2f6fe8", "#9b6cfa"]}
      />
    </div>
  );
}
