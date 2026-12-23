import type { GameId } from '../types';

export function CompassRose({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 120" fill="none" aria-hidden="true" className={className}>
      <g stroke="currentColor" strokeWidth="0.7" opacity="0.55">
        <circle cx="60" cy="60" r="55" />
        <circle cx="60" cy="60" r="45" opacity="0.5" />
      </g>
      <g stroke="currentColor" strokeWidth="0.7" opacity="0.5">
        <path d="M60 5v7M60 108v7M5 60h7M108 60h7" />
        <path d="M21.1 21.1l4.9 4.9M94 94l4.9 4.9M98.9 21.1 94 26M26 94l-4.9 4.9" />
      </g>
      <path d="M60 15 64.6 55.4 105 60 64.6 64.6 60 105 55.4 64.6 15 60 55.4 55.4Z" fill="currentColor" opacity="0.92" />
      <path d="M60 32 62.7 57.3 88 60 62.7 62.7 60 88 57.3 62.7 32 60 57.3 57.3Z" fill="currentColor" opacity="0.32" />
      <circle cx="60" cy="60" r="3" fill="var(--color-obsidian, #0d1015)" />
      <circle cx="60" cy="60" r="1.1" fill="currentColor" />
    </svg>
  );
}

/** Bespoke emblems: a woven diamond, a sapphire crystal and an ember. */
export function GameMark({ game, className = 'h-7 w-7' }: { game: GameId; className?: string }) {
  if (game === 'fefw') {
    return (
      <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" className={className}>
        <g stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round">
          <path d="M16 2.5 29.5 16 16 29.5 2.5 16Z" />
          <path d="M16 8.2 23.8 16 16 23.8 8.2 16Z" opacity="0.7" />
          <path d="M8.2 8.2 23.8 23.8M23.8 8.2 8.2 23.8" opacity="0.55" />
        </g>
        <circle cx="16" cy="16" r="1.7" fill="currentColor" />
      </svg>
    );
  }
  if (game === 'ffr') {
    return (
      <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" className={className}>
        <g stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round">
          <path d="M16 2 26.8 8.4 26.8 23.6 16 30 5.2 23.6 5.2 8.4Z" />
          <path d="M5.2 8.4H26.8M16 2v28M10.4 8.4 16 30l5.6-21.6" opacity="0.65" />
        </g>
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" className={className}>
      <g stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round">
        <path d="M17 2.5c2.4 6 7.6 8.4 7.6 16.4 0 6.6-3.8 10.6-8.6 10.6s-8.6-3.6-8.6-10c0-4 2.3-6.6 3.8-9.8 1.2 2.4 2.4 3.2 3.8 3.2-.4-5.2.4-8.2 2-10.4Z" />
        <path d="M16.4 18.6c1.6 2.2 2.8 3.2 2.8 5.6 0 2.2-1.4 3.6-3 3.6s-3-1.4-3-3.6c0-2.2 1.8-3.4 3.2-5.6Z" opacity="0.65" />
      </g>
    </svg>
  );
}
