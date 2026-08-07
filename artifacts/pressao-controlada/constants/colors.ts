/**
 * Semantic design tokens for the mobile app.
 *
 * These tokens mirror the naming conventions used in web artifacts (index.css)
 * so that multi-artifact projects share a cohesive visual identity.
 *
 * Replace the placeholder values below with values that match the project's
 * brand. If a sibling web artifact exists, read its index.css and convert the
 * HSL values to hex so both artifacts use the same palette.
 *
 * To add dark mode, add a `dark` key with the same token names.
 * The useColors() hook will automatically pick it up.
 */

const colors = {
  light: {
    // Pressão Controlada visual language: calm navy, cobalt, and soft lavender.
    text: '#10233F',
    tint: '#4169E1',

    // Core surfaces
    background: '#F7F9FC',
    foreground: '#10233F',

    // Cards / elevated surfaces
    card: '#FFFFFF',
    cardForeground: '#10233F',

    // Primary action color (buttons, links, active states)
    primary: '#4169E1',
    primaryForeground: '#ffffff',

    // Secondary / less-emphasis interactive surfaces
    secondary: '#EAF0FF',
    secondaryForeground: '#24437A',

    // Muted / subdued elements (dividers, timestamps, placeholders)
    muted: '#EEF2F7',
    mutedForeground: '#6F7F99',

    // Accent highlights (badges, selected items, focus rings)
    accent: '#EEE9FF',
    accentForeground: '#5B4BB7',

    // Destructive actions (delete, error states)
    destructive: '#D95363',
    destructiveForeground: '#ffffff',

    // Borders and input outlines
    border: '#DFE6F0',
    input: '#D5DEEC',

    success: '#2D9B78',
    warning: '#D99138',
    dangerSoft: '#FCECEE',
    navySoft: '#EAF0FF',
    lavenderSoft: '#F1EEFF',
  },

  dark: {
    text: '#F2F5FA',
    tint: '#89A4FF',
    background: '#0D1626',
    foreground: '#F2F5FA',
    card: '#152237',
    cardForeground: '#F2F5FA',
    primary: '#89A4FF',
    primaryForeground: '#0D1626',
    secondary: '#1C2D49',
    secondaryForeground: '#DDE6FF',
    muted: '#1A293E',
    mutedForeground: '#9BAAC1',
    accent: '#282244',
    accentForeground: '#C9C1FF',
    destructive: '#F08391',
    destructiveForeground: '#2A1015',
    border: '#283951',
    input: '#34455F',
    success: '#59C29E',
    warning: '#F0B968',
    dangerSoft: '#3B202A',
    navySoft: '#1C2D49',
    lavenderSoft: '#282244',
  },

  radius: 18,
};

export default colors;
