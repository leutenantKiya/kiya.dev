import type { ReactNode } from "react";

/** One section of a case study: its heading, then its words. */
export function Room({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2>{title}</h2>
      {children}
    </section>
  );
}
