import { Platform } from 'react-native';

/** Architectural Elegance tokens (STITCH-UI DESIGN.md). */
export const colors = {
  navy: '#0F2A44',
  navyDeep: '#0A1C2E',
  gold: '#C9A24D',
  goldDeep: '#795905',
  goldText: '#A8802F',
  goldWash: '#FFF7E3',
  surface: '#F7F9FF',
  surfaceLow: '#EDF4FF',
  white: '#FFFFFF',
  ink: '#0F1D29',
  inkSoft: '#43474D',
  slate: '#6C7A89',
  hair: 'rgba(15,42,68,0.08)',
  border: 'rgba(15,42,68,0.15)',
  emerald: '#10B981',
  whatsapp: '#25D366',
  danger: '#BA1A1A',
};

export const fonts = {
  display: Platform.select({ ios: 'Georgia', android: 'serif', default: 'serif' }),
};

export const shadow = {
  shadowColor: '#0F2A44',
  shadowOpacity: 0.08,
  shadowRadius: 16,
  shadowOffset: { width: 0, height: 6 },
  elevation: 3,
};
