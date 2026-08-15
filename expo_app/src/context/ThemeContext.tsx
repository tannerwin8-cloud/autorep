// src/context/ThemeContext.tsx
import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type ThemeType = 'light' | 'dark';

export interface ThemeColors {
  background: string;
  card: string;
  border: string;
  text: string;
  textMuted: string;
  primary: string;
  accent: string;
  tabBarBg: string;
  tabBarBorder: string;
  activeTab: string;
  inactiveTab: string;
  inputBg: string;
  placeholder: string;
  overlay: string;
  modalCard: string;
  cardOverlay: string;
}

export const themeColors: Record<ThemeType, ThemeColors> = {
  dark: {
    background: '#0f172a',
    card: '#1e293b',
    border: '#334155',
    text: '#f1f5f9',
    textMuted: '#64748b',
    primary: '#2563eb',
    accent: '#60a5fa',
    tabBarBg: '#0f172a',
    tabBarBorder: '#1e293b',
    activeTab: '#3b82f6',
    inactiveTab: '#475569',
    inputBg: '#1e293b',
    placeholder: '#475569',
    overlay: 'rgba(0,0,0,0.75)',
    modalCard: '#0f172a',
    cardOverlay: 'rgba(255,255,255,0.02)',
  },
  light: {
    background: '#f8fafc',
    card: '#ffffff',
    border: '#e2e8f0',
    text: '#0f172a',
    textMuted: '#64748b',
    primary: '#2563eb',
    accent: '#3b82f6',
    tabBarBg: '#ffffff',
    tabBarBorder: '#e2e8f0',
    activeTab: '#2563eb',
    inactiveTab: '#94a3b8',
    inputBg: '#f1f5f9',
    placeholder: '#94a3b8',
    overlay: 'rgba(0,0,0,0.5)',
    modalCard: '#ffffff',
    cardOverlay: 'rgba(0,0,0,0.01)',
  }
};

interface ThemeContextType {
  theme: ThemeType;
  colors: ThemeColors;
  setTheme: (theme: ThemeType) => Promise<void>;
  toggleTheme: () => Promise<void>;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

const THEME_KEY = 'vincons_theme_mode';

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeType>('dark');

  useEffect(() => {
    AsyncStorage.getItem(THEME_KEY).then((savedTheme) => {
      if (savedTheme === 'light' || savedTheme === 'dark') {
        setThemeState(savedTheme);
      }
    });
  }, []);

  const setTheme = async (newTheme: ThemeType) => {
    await AsyncStorage.setItem(THEME_KEY, newTheme);
    setThemeState(newTheme);
  };

  const toggleTheme = async () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    await setTheme(nextTheme);
  };

  const colors = themeColors[theme];

  return (
    <ThemeContext.Provider value={{ theme, colors, setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}
