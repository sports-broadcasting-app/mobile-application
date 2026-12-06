/**
 * The tab icons on the 24 pt grid, in layers so parts can move: the same
 * drawings as the PNG templates they replace (calendar, cup, six-lobe gear,
 * each with the brand's play). Outline = inactive; stand + body + play =
 * active (the play is drawn over the body in the lens color).
 */

/** Six rounded lobes: r = 8.2 + 1.55·cos(6θ) around (12, 12). */
const GEAR =
  'M21.75 12.00 L21.61 12.63 L21.22 13.21 L20.62 13.72 L19.92 14.12 L19.20 14.45 L18.56 14.72 L18.07 14.99 L17.76 15.32 L17.63 15.76 L17.64 16.32 L17.72 17.02 L17.80 17.80 L17.80 18.61 L17.66 19.38 L17.35 20.01 L16.88 20.44 L16.26 20.64 L15.56 20.59 L14.83 20.33 L14.12 19.92 L13.48 19.46 L12.93 19.04 L12.44 18.75 L12.00 18.65 L11.56 18.75 L11.07 19.04 L10.52 19.46 L9.88 19.92 L9.17 20.33 L8.44 20.59 L7.74 20.64 L7.13 20.44 L6.65 20.01 L6.34 19.38 L6.20 18.61 L6.20 17.80 L6.28 17.02 L6.36 16.32 L6.37 15.76 L6.24 15.32 L5.93 14.99 L5.44 14.72 L4.80 14.45 L4.08 14.12 L3.38 13.72 L2.78 13.21 L2.39 12.63 L2.25 12.00 L2.39 11.37 L2.78 10.79 L3.38 10.28 L4.08 9.88 L4.80 9.55 L5.44 9.28 L5.93 9.01 L6.24 8.68 L6.37 8.24 L6.36 7.68 L6.28 6.98 L6.20 6.20 L6.20 5.39 L6.34 4.62 L6.65 3.99 L7.12 3.56 L7.74 3.36 L8.44 3.41 L9.17 3.67 L9.88 4.08 L10.52 4.54 L11.07 4.96 L11.56 5.25 L12.00 5.35 L12.44 5.25 L12.93 4.96 L13.48 4.54 L14.12 4.08 L14.83 3.67 L15.56 3.41 L16.26 3.36 L16.88 3.56 L17.35 3.99 L17.66 4.62 L17.80 5.39 L17.80 6.20 L17.72 6.98 L17.64 7.68 L17.63 8.24 L17.76 8.67 L18.07 9.01 L18.56 9.28 L19.20 9.55 L19.92 9.88 L20.62 10.28 L21.22 10.79 L21.61 11.37Z';

export const TAB_ICON_PATHS = {
  jogos: {
    outline: {
      frame:
        'M6 5h12a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3z',
      lines: 'M3 9.5h18M8 2.8v4M16 2.8v4',
      play: 'M10.2 12v6l5-3z',
    },
    stand: 'M8 2.8v4M16 2.8v4',
    body: 'M3 8a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v1H3z M3 10.2h18V18a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z',
    play: 'M10.2 12v6l5-3z',
    /** The body in two: the strip under the rings and the page below it. */
    top: 'M3 8a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v1H3z',
    page: 'M3 10.2h18V18a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z',
    /** The old page torn off on activation: a perforated top edge (12 teeth). */
    sheet:
      'M3 10.4l1.5 .9 1.5-.9 1.5 .9 1.5-.9 1.5 .9 1.5-.9 1.5 .9 1.5-.9 1.5 .9 1.5-.9 1.5 .9 1.5-.9V18a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z',
    sheetPlay: 'M10.2 12.4v5.6l4.7-2.8z',
  },
  classificacao: {
    outline: {
      frame: 'M7 5.2v4.6a5 5 0 0 0 10 0V5.2',
      lines: 'M12 15v4.2M8.6 21h6.8',
      play: 'M10.6 7.6v4.6l3.8-2.3z',
    },
    /** Rim and handles: solid in both states. */
    solid:
      'M6.5 2.8h11a1.3 1.3 0 0 1 0 2.6h-11a1.3 1.3 0 0 1 0-2.6z M6.6 6.2H3.7a.8.8 0 0 0-.7 1.2A4.2 4.2 0 0 0 6.8 9.8z M17.4 6.2h2.9a.8.8 0 0 1 .7 1.2 4.2 4.2 0 0 1-3.8 2.4z',
    stand: 'M12 15v4.2M8.6 21h6.8',
    body: 'M6 4.2h12v5.6a6 6 0 0 1-12 0z',
    play: 'M10.6 7.6v4.6l3.8-2.3z',
  },
  configuracoes: {
    outline: { frame: GEAR, lines: '', play: 'M10.2 9v6l5-3z' },
    stand: '',
    body: GEAR,
    play: 'M10.2 9v6l5-3z',
  },
} as const;

export type TabIconName = keyof typeof TAB_ICON_PATHS;
