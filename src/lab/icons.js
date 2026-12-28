const icon = (paths, size = 26, width = 2.5) =>
  `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;

export const I = {
  play: (s = 28) => icon('<path d="M7 4l13 8-13 8z" fill="currentColor"/>', s),
  stop: (s = 44) => icon('<rect x="5" y="5" width="14" height="14" rx="3" fill="currentColor"/>', s),
  gear: () => icon('<path d="M19.15 10.08L22.24 10.19L22.24 13.81L19.15 13.92L18.41 15.7L20.52 17.97L17.97 20.52L15.7 18.41L13.92 19.15L13.81 22.24L10.19 22.24L10.08 19.15L8.3 18.41L6.03 20.52L3.48 17.97L5.59 15.7L4.85 13.92L1.76 13.81L1.76 10.19L4.85 10.08L5.59 8.3L3.48 6.03L6.03 3.48L8.3 5.59L10.08 4.85L10.19 1.76L13.81 1.76L13.92 4.85L15.7 5.59L17.97 3.48L20.52 6.03L18.41 8.3Z" fill="currentColor" stroke-width="1.5"/><circle cx="12" cy="12" r="3.4" fill="var(--card)" stroke="none"/>', 32),
  sun: () => icon('<circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M5 5l1.700 1.700M17.300 17.300L19 19M19 5l-1.700 1.700M6.700 17.300L5 19"/>'),
  moon: () => icon('<path d="M20 14.500A8.500 8.500 0 119.500 4a7 7 0 0010.500 10.500z"/>'),
  back: () => icon('<path d="M15 5l-7 7 7 7"/>'),
  book: (s) => icon('<path d="M4 4h6a2 2 0 012 2v14a2 2 0 00-2-2H4zM20 4h-6a2 2 0 00-2 2v14a2 2 0 012-2h6z"/>', s),
  close: () => icon('<path d="M6 6l12 12M18 6L6 18"/>'),
  undo: () => icon('<path d="M8 4L3 9l5 5M3 9h11a6 6 0 010 12H8"/>', 24),
  film: () => icon('<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 9l5 3-5 3z" fill="currentColor"/>', 24),
  swing: () => icon('<path d="M4 14a8 8 0 0116 0M1.500 11L4 14l3-2.500M17 11.500l3 2.500 2.500-3"/>'),
  clear: () => icon('<path d="M4 3v5h5M4.500 8A9 9 0 113 12M9.500 9.500l5 5m0-5l-5 5"/>', 24),
  link: () => icon('<path d="M10 14a4 4 0 005.700 0l3.500-3.500a4 4 0 00-5.700-5.700L12 6.300M14 10a4 4 0 00-5.700 0l-3.500 3.500a4 4 0 005.700 5.700L12 17.700"/>', 22),
  line: () => '<svg aria-hidden="true" width="30" height="24" viewBox="0 0 30 24"><path d="M2 20C12 20 18 14 27 4" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-dasharray="5 6"/></svg>',
  recenter: () => icon('<path d="M4 9V5a1 1 0 011-1h4M15 4h4a1 1 0 011 1v4M20 15v4a1 1 0 01-1 1h-4M9 20H5a1 1 0 01-1-1v-4"/><circle cx="12" cy="12" r="2.5" fill="currentColor"/>', 24),
  home: () => icon('<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>', 24),
};
export const star = (on, size = 84) =>
  `<svg aria-hidden="true" class="star ${on ? 'on' : ''}" width="${size}" height="${size}" viewBox="0 0 24 24" stroke-width="1.5" stroke-linejoin="round"><path d="M12 2l3 6.600 7 .700-5.300 4.800 1.500 7-6.200-3.600-6.200 3.600 1.500-7L2 9.300l7-.700z"/></svg>`;
