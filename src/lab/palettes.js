// Colours of the 3D board. The interface has the same colours as CSS variables in lab.css.
const shared = { lime: '#C4D600', red: '#E4545C', blue: '#00A3E0', photon: '#FFC83D', gun: '#A3B0BC', kicker: '#8E6BE8' };
export const PALETTES = {
  light: { ...shared, guide: '#8A5CE6', pass: '#3E9B2A', dark: false, bg: '#F1F4EA', table: '#FFFFFF', tableGrid: '#DDE3D0', yoke: '#FFFFFF', stand: '#CFD6C2', wall: '#B9C4CC', wallTop: '#E3EAEE', trail: '#7E867A', shadow: '#27251F', lawn: '#DCE9B0', title: { ground: '#DCEFB4', walk: '#FFF3C4' },
    light: { hemi: 0.95, sun: 2.25 }, night: { bg: '#2C3B57', grid: '#6F86A8', hemi: 0.34, sun: 0.42 } },
  dark: { ...shared, guide: '#B9A0FF', pass: '#8BE05A', blue: '#25B6F0', red: '#F0686F', dark: true, bg: '#0F1822', table: '#22344A', tableGrid: '#34495F', yoke: '#EEF3F5', stand: '#5C7388', wall: '#6D8296', wallTop: '#9DB0C0', trail: '#A9BAC8', shadow: '#02060B', lawn: '#33420F', title: { ground: '#2C3B57', walk: '#3D5170' },
    light: { hemi: 0.75, sun: 2 }, night: { bg: '#070D16', grid: '#1B2B3E', hemi: 0.13, sun: 0.5 } },
};
