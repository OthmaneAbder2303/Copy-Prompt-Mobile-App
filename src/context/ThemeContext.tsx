import React, { createContext, useContext, useState, useEffect } from 'react';
import { useColorScheme } from 'react-native';

// 🎨 Palette mise à jour aux couleurs officielles de Copy & Prompt (Version Web)
export const themes = {
  light: {
    background: '#FF9F1C',      // L'orange vibrant caractéristique du fond web
    card: '#FFFFFF',            // Les cartes blanches bien nettes pour contraster sur l'orange
    text: '#1A1A1A',            // Un noir presque pur pour une lisibilité maximale
    subtext: '#555555',         // Gris foncé pour les descriptions
    border: '#E5E5EA',          // Bordure fine et claire
    primary: '#FF6B00',         // L'orange foncé/vif utilisé pour les boutons d'action (comme "Explore")
  },
  dark: {
    background: '#120A00',      // Un noir très profond teinté d'orange (Warm Black) pour rester dans le thème
    card: '#221502',            // Des cartes légèrement plus claires aux reflets chocolat/ambre
    text: '#FFFFFF',            // Texte blanc pour le mode sombre
    subtext: '#A69280',         // Gris chaud texturé pour les descriptions secondaires
    border: '#3D2608',          // Bordures sombres cuivrées
    primary: '#FF9F1C',         // L'orange repasse en couleur principale pour briller dans le noir
  },
};

const ThemeContext = createContext({
  theme: themes.dark, // par défaut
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