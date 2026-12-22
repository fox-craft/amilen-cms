'use client';

import { useEffect, useId, useRef, useState } from 'react';

/** Draws a diagram in the browser. The library is only downloaded on pages that have one. */
export function Mermaid({ definition, description }: { definition: string; description: string }) {
  const id = `diagram-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const ref = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      const { default: mermaid } = await import('mermaid');
      mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', theme: 'neutral', suppressErrorRendering: true });
      const { svg } = await mermaid.render(id, definition);
      if (active && ref.current) ref.current.innerHTML = svg;
    })().catch(() => active && setFailed(true));
    return () => { active = false; };
  }, [definition, id]);

  // If drawing fails, readers still get the written description.
  if (failed) return <p>{description}</p>;
  return <div ref={ref} role="img" aria-label={description} style={{ minHeight: '8rem', overflowX: 'auto' }} />;
}
