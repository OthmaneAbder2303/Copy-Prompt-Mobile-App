import React, { createContext, useContext, useState, useEffect } from 'react';
import { useColorScheme } from 'react-native';

// ─────────────────────────────────────────────────────────────────────────────
// 🎨 Helper : dérive une teinte transparente à partir d'un hex + une opacité (0-1)
// Évite les suffixes hex "magiques" (`+ '18'`, `+ '1F'`...) éparpillés dans les
// écrans : `hexAlpha(theme.primary, 0.12)` est explicite et sans erreur.
// ─────────────────────────────────────────────────────────────────────────────
export function hexAlpha(hex: string, opacity: number): string {
  const clamped = Math.round(Math.min(Math.max(opacity, 0), 1) * 255);
  const alphaHex = clamped.toString(16).padStart(2, '0').toUpperCase();
  return `${hex}${alphaHex}`;
}

// ─────────────────────────────────────────────────────────────────────────────
// 🟧 Rampe orange (identité de marque) — partagée entre les deux modes, seuls
// les rôles assignés (primary / background / accents) changent selon le thème.
// ─────────────────────────────────────────────────────────────────────────────
const orange = {
  50: '#FFF4E5',
  100: '#FFE3C2',
  200: '#FFCB94',
  300: '#FFB266',
  400: '#FF9F1C',
  500: '#FF6B00',
  600: '#E65F00',
  700: '#CC5400',
  800: '#A64300',
  900: '#802F00',
};

// ─────────────────────────────────────────────────────────────────────────────
// ⚪ Rampe neutre "froide" pour le mode clair (basée sur #1A1A1A / #555 / #E5E5EA)
// ─────────────────────────────────────────────────────────────────────────────
const neutralCool = {
  50: '#FAFAFA',
  100: '#F2F2F2',
  200: '#E5E5EA',
  300: '#D1D1D6',
  400: '#A6A6AD',
  500: '#7A7A80',
  600: '#555555',
  700: '#3A3A3C',
  800: '#242426',
  900: '#1A1A1A',
};

// ─────────────────────────────────────────────────────────────────────────────
// 🟤 Rampe neutre "chaude" (chocolat/ambre) pour le mode sombre, basée sur les
// valeurs officielles #120A00 / #221502 / #3D2608 / #A69280
// ─────────────────────────────────────────────────────────────────────────────
const neutralWarm = {
  50: '#FFFFFF',
  100: '#E8DFD2',
  200: '#C9BBA8',
  300: '#A69280',
  400: '#7D5A2E',
  500: '#5C3D14',
  600: '#3D2608',
  700: '#221502',
  800: '#1B0F00',
  900: '#120A00',
};

// ─────────────────────────────────────────────────────────────────────────────
// 🚦 Couleurs sémantiques (feedback), volontairement isolées du reste de la
// palette de marque. À réserver aux cas fonctionnels réels (erreurs de
// formulaire, confirmations, alertes) — pas comme accent décoratif.
// Si tu préfères rester 100% mono-teinte orange, ignore `theme.status.*`
// et retombe sur `theme.primary` / `theme.text` comme précédemment.
// ─────────────────────────────────────────────────────────────────────────────
const status = {
  success: '#22C55E',
  warning: '#F5A623',
  danger: '#E5484D',
  info: '#3B82F6',
};

const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
};

const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  pill: 999,
};

const typography = {
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '500' as const },
  body: { fontSize: 14, lineHeight: 20, fontWeight: '400' as const },
  subtitle: { fontSize: 16, lineHeight: 22, fontWeight: '600' as const },
  title: { fontSize: 20, lineHeight: 26, fontWeight: '700' as const },
  headline: { fontSize: 28, lineHeight: 34, fontWeight: '800' as const },
};

const motion = {
  fast: 180,
  base: 260,
  slow: 420,
  breathing: 2200,
};

type GradientColors = [string, string, ...string[]];

const createElevation = (shadowColor: string, strong = false) => ({
  none: {
    shadowColor,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
  },
  low: {
    shadowColor,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: strong ? 0.22 : 0.08,
    shadowRadius: 10,
    elevation: 2,
  },
  medium: {
    shadowColor,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: strong ? 0.28 : 0.12,
    shadowRadius: 18,
    elevation: 4,
  },
  high: {
    shadowColor,
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: strong ? 0.34 : 0.16,
    shadowRadius: 28,
    elevation: 8,
  },
});

// ─────────────────────────────────────────────────────────────────────────────
// 🎨 Thèmes enrichis
// ─────────────────────────────────────────────────────────────────────────────
export const themes = {
  light: {
    // ── Rôles de base (inchangés, pour compatibilité avec l'existant) ──────
    background: '#FFF8EF',          // Fond clair chaleureux, pas un plein écran orange
    card: '#FFFFFF',                // Cartes blanches nettes
    text: neutralCool[900],         // Noir quasi pur
    subtext: neutralCool[600],      // Gris foncé
    textSecondary: neutralCool[600],
    border: neutralCool[200],       // Bordure fine claire
    primary: orange[500],           // Orange vif des CTA

    // ── Rôles enrichis ───────────────────────────────────────────────────
    backgroundAlt: orange[50],         // Variante douce (headers, hero bands)
    surface: '#FFFFFF',                // Alias explicite de `card`
    surfaceElevated: '#FFFFFF',        // Modals / popovers (légère élévation via ombre, pas couleur)
    divider: neutralCool[100],         // Séparateurs très discrets
    borderStrong: neutralCool[300],    // Bordure d'emphase (input focus, cartes actives)

    textTertiary: neutralCool[400],    // Placeholders, timestamps, méta discrète
    textInverse: '#FFFFFF',            // Texte/icônes sur fond `primary`

    primaryDark: orange[700],          // État pressé / hover
    primaryLight: orange[300],         // Accent clair (icônes actives sur fond clair)
    primarySoft: hexAlpha(orange[500], 0.12),   // Fond de badge / chip
    primarySofter: hexAlpha(orange[500], 0.08), // Fond très léger (survol, sélection)
    onPrimary: '#FFFFFF',              // Alias sémantique de textInverse

    overlay: hexAlpha(neutralCool[900], 0.45), // Fond des modals
    shadow: 'rgba(26,26,26,0.12)',             // Couleur d'ombre portée

    // Rampe brute, pour les cas avancés (graphiques, dégradés custom, etc.)
    scale: { orange, neutral: neutralCool },
    status,
    spacing,
    radius,
    typography,
    motion,
    gradients: {
      primarySoft: [orange[200], orange[400], orange[500]] as GradientColors,
      background: ['#FFF8EF', orange[50], '#FFFFFF'] as GradientColors,
    },
    elevation: createElevation('rgba(26,26,26,0.18)'),
  },
  dark: {
    // ── Rôles de base (inchangés) ───────────────────────────────────────
    background: neutralWarm[900],   // Noir chaud profond
    card: neutralWarm[700],         // Cartes chocolat/ambre
    text: '#FFFFFF',
    subtext: neutralWarm[300],
    textSecondary: neutralWarm[300],
    border: neutralWarm[600],
    primary: orange[400],           // Orange qui brille sur fond sombre

    // ── Rôles enrichis ───────────────────────────────────────────────────
    backgroundAlt: neutralWarm[800],
    surface: neutralWarm[700],
    surfaceElevated: neutralWarm[600],    // Modals légèrement plus clairs que les cartes
    divider: neutralWarm[600],
    borderStrong: neutralWarm[500],

    textTertiary: neutralWarm[200],
    textInverse: neutralWarm[900],        // Texte sur fond `primary` (orange clair → texte sombre lisible)

    primaryDark: orange[600],
    primaryLight: orange[300],
    primarySoft: hexAlpha(orange[400], 0.16),
    primarySofter: hexAlpha(orange[400], 0.10),
    onPrimary: neutralWarm[900],

    overlay: hexAlpha('#000000', 0.6),
    shadow: 'rgba(0,0,0,0.5)',

    scale: { orange, neutral: neutralWarm },
    status,
    spacing,
    radius,
    typography,
    motion,
    gradients: {
      primarySoft: [orange[700], orange[500], orange[300]] as GradientColors,
      background: [neutralWarm[900], neutralWarm[800], neutralWarm[700]] as GradientColors,
    },
    elevation: createElevation('rgba(0,0,0,0.65)', true),
  },
};

export type AppTheme = typeof themes.light;

const ThemeContext = createContext({
  theme: themes.dark as AppTheme, // par défaut
  isDarkMode: true,
  toggleTheme: () => {},
});

export const ThemeProvider = ({ children }: { children: React.ReactNode }) => {
  const systemColorScheme = useColorScheme();
  const [isDarkMode, setIsDarkMode] = useState(systemColorScheme === 'dark');

  useEffect(() => {
    setIsDarkMode(systemColorScheme === 'dark');
  }, [systemColorScheme]);

  const toggleTheme = () => {
    setIsDarkMode(!isDarkMode);
  };

  const theme = isDarkMode ? themes.dark : themes.light;

  return (
    <ThemeContext.Provider value={{ theme, isDarkMode, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);
