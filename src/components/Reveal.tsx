import { motion, useReducedMotion, type Variants } from 'framer-motion';
import type { ReactNode } from 'react';

/**
 * Scroll reveal for the landing page: content fades in and rises 16px the first time it
 * scrolls into view, then stays put. Visitors who ask for reduced motion see it straight away.
 */

const EASE = [0.22, 1, 0.36, 1] as const; // ease-out, settles softly
const item: Variants = {
  hidden: { opacity: 0, y: 16 },
  shown: { opacity: 1, y: 0, transition: { duration: 0.5, ease: EASE } },
};
const viewport = { once: true, amount: 0.15, margin: '0px 0px -60px 0px' } as const;

type Tag = 'div' | 'ol' | 'ul' | 'li';

/** One block that appears on its own. */
export function Reveal({ children, className, delay = 0, as = 'div' }: { children: ReactNode; className?: string; delay?: number; as?: Tag }) {
  const reduce = useReducedMotion();
  const M = motion[as];
  if (reduce) return <M className={className}>{children}</M>;
  const variants: Variants = delay ? { hidden: item.hidden, shown: { opacity: 1, y: 0, transition: { duration: 0.5, ease: EASE, delay } } } : item;
  return (
    <M className={className} variants={variants} initial="hidden" whileInView="shown" viewport={viewport}>
      {children}
    </M>
  );
}

/** A list or grid whose RevealItem children appear one after another. */
export function RevealGroup({ children, className, as = 'div', stagger = 0.07 }: { children: ReactNode; className?: string; as?: Tag; stagger?: number }) {
  const reduce = useReducedMotion();
  const M = motion[as];
  if (reduce) return <M className={className}>{children}</M>;
  return (
    <M className={className} initial="hidden" whileInView="shown" viewport={viewport} variants={{ hidden: {}, shown: { transition: { staggerChildren: stagger } } }}>
      {children}
    </M>
  );
}

export function RevealItem({ children, className, as = 'div' }: { children: ReactNode; className?: string; as?: Tag }) {
  const M = motion[as];
  return (
    <M className={className} variants={item}>
      {children}
    </M>
  );
}
