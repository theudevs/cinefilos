export const theme = {
  colors: {
    brand: '#D71920',
    brandDark: '#A51016',
    header: '#121216',
    text: '#1F1F26',
    secondaryText: '#6B6B76',
    background: '#FFFFFF',
    surface: '#F7F7F9',
    border: '#E1E1E7',
    dangerSurface: '#FFF4F4',
    success: '#0F7B4F',
  },
  spacing: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 },
  radius: { sm: 8, md: 12, lg: 18 },
  typography: {
    body: { fontSize: 16, lineHeight: 24 },
    caption: { fontSize: 14, lineHeight: 20 },
    title: { fontSize: 26, lineHeight: 32, fontWeight: '700' as const },
    heading: { fontSize: 20, lineHeight: 26, fontWeight: '700' as const },
  },
} as const;
