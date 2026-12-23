import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement>;

const base = {
  viewBox: '0 0 20 20',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
};

export function SearchIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <circle cx="8.6" cy="8.6" r="5.1" />
      <path d="m12.5 12.5 4 4" />
    </svg>
  );
}

export function PinIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M10 17.2s5.2-4.5 5.2-8.6a5.2 5.2 0 1 0-10.4 0c0 4.1 5.2 8.6 5.2 8.6Z" />
      <circle cx="10" cy="8.5" r="1.7" />
    </svg>
  );
}

export function ArrowRightIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M3.5 10h13M12 5.5 16.5 10 12 14.5" />
    </svg>
  );
}

export function ArrowUpRightIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M5.5 14.5 14.5 5.5M7 5.5h7.5V13" />
    </svg>
  );
}

export function ChevronDownIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="m5 7.5 5 5 5-5" />
    </svg>
  );
}

export function CloseIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="m5 5 10 10M15 5 5 15" />
    </svg>
  );
}

export function DownloadIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M10 3v9.5M6.2 9l3.8 3.8L13.8 9M3.8 16.2h12.4" />
    </svg>
  );
}

export function UploadIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M10 12.5V3M6.2 6.8 10 3l3.8 3.8M3.8 16.2h12.4" />
    </svg>
  );
}

export function CompassNeedleIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <circle cx="10" cy="10" r="7.2" />
      <path d="m13.4 6.6-1.7 5.1-5.1 1.7 1.7-5.1 5.1-1.7Z" />
    </svg>
  );
}

export function CheckIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="m4.5 10.4 3.5 3.5 7.5-7.8" />
    </svg>
  );
}

export function SlidersIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M3.5 6h7M13.5 6h3M3.5 14h3M9.5 14h7" />
      <circle cx="12" cy="6" r="1.5" />
      <circle cx="8" cy="14" r="1.5" />
    </svg>
  );
}
