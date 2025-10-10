export function getDefaultPalettes(hotel_id: string) {
  const luxo = {
    hotel_id,
    name: 'Luxo Dourado',
    is_default: true,
    tokens: {
      background: '40 20% 98%', foreground: '210 15% 15%',
      card: '45 100% 96%', 'card-foreground': '210 15% 15%',
      popover: '45 100% 97%', 'popover-foreground': '210 15% 15%',
      primary: '45 90% 55%', 'primary-foreground': '210 15% 15%', 'primary-hover': '45 85% 50%', 'primary-light': '45 95% 85%',
      secondary: '210 45% 25%', 'secondary-foreground': '0 0% 98%', 'secondary-hover': '210 45% 20%',
      accent: '200 25% 90%', 'accent-foreground': '210 15% 15%',
      muted: '40 15% 95%', 'muted-foreground': '210 10% 45%',
      success: '145 65% 45%', 'success-foreground': '0 0% 98%',
      warning: '45 95% 55%', 'warning-foreground': '210 15% 15%',
      destructive: '0 70% 55%', 'destructive-foreground': '0 0% 98%',
      border: '40 15% 88%', input: '40 15% 88%', ring: '45 90% 55%',
      'navbar-background': '210 15% 8%',
      'navbar-border': '210 15% 18%',
      'navbar-foreground': '0 0% 98%',
      'footer-background': '210 15% 10%',
      'footer-foreground': '40 20% 95%',
    'gradient-overlay': 'linear-gradient(to bottom, hsla(210,15%,15%,0) 0%, hsla(210,15%,15%,0.75) 100%)',
    'image-overlay': 'linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.5) 100%)',
    'modal-overlay': 'rgba(0,0,0,0.8)'
    }
  } as const;

  const azul = {
    hotel_id, name: 'Azul Marinho', is_default: false, tokens: {
      background: '210 25% 97%', foreground: '215 28% 17%',
      card: '210 30% 98%', 'card-foreground': '215 28% 17%',
      popover: '210 30% 98%', 'popover-foreground': '215 28% 17%',
      primary: '210 60% 40%', 'primary-foreground': '0 0% 98%', 'primary-hover': '210 60% 36%', 'primary-light': '210 60% 90%',
      secondary: '215 26% 25%', 'secondary-foreground': '0 0% 98%', 'secondary-hover': '215 26% 20%',
      accent: '205 50% 92%', 'accent-foreground': '215 28% 17%',
      muted: '210 20% 92%', 'muted-foreground': '215 16% 45%',
      success: '150 45% 42%', 'success-foreground': '0 0% 98%',
      warning: '38 90% 58%', 'warning-foreground': '215 28% 17%',
      destructive: '0 72% 52%', 'destructive-foreground': '0 0% 98%',
      border: '210 20% 88%', input: '210 20% 88%', ring: '210 60% 40%',
      'navbar-background': '210 25% 96%',
      'navbar-border': '210 20% 88%',
      'navbar-foreground': '0 0% 98%',
      'footer-background': '210 30% 98%',
      'footer-foreground': '215 28% 17%',
      'gradient-overlay': 'linear-gradient(to bottom, hsla(215,28%,17%,0) 0%, hsla(215,28%,17%,0.7) 100%)',
      'image-overlay': 'linear-gradient(180deg, rgba(255,255,255,0) 0%, rgba(0,0,0,0.35) 100%)',
      'modal-overlay': 'rgba(0,0,0,0.8)'
    }
  } as const;

  const esmeralda = {
    hotel_id, name: 'Verde Esmeralda', is_default: false, tokens: {
      background: '140 20% 97%', foreground: '160 20% 15%',
      card: '140 30% 98%', 'card-foreground': '160 20% 15%',
      popover: '140 30% 98%', 'popover-foreground': '160 20% 15%',
      primary: '160 60% 38%', 'primary-foreground': '0 0% 98%', 'primary-hover': '160 60% 34%', 'primary-light': '160 60% 90%',
      secondary: '155 25% 24%', 'secondary-foreground': '0 0% 98%', 'secondary-hover': '155 25% 20%',
      accent: '150 40% 92%', 'accent-foreground': '160 20% 15%',
      muted: '140 20% 92%', 'muted-foreground': '160 12% 45%',
      success: '145 65% 42%', 'success-foreground': '0 0% 98%',
      warning: '45 90% 55%', 'warning-foreground': '160 20% 15%',
      destructive: '0 70% 52%', 'destructive-foreground': '0 0% 98%',
      border: '140 18% 86%', input: '140 18% 86%', ring: '160 60% 38%',
      'navbar-background': '140 30% 96%',
      'navbar-border': '140 18% 86%',
      'navbar-foreground': '0 0% 98%',
      'footer-background': '140 30% 98%',
      'footer-foreground': '160 20% 15%',
      'gradient-overlay': 'linear-gradient(to bottom, hsla(160,20%,15%,0) 0%, hsla(160,20%,15%,0.7) 100%)',
      'image-overlay': 'linear-gradient(180deg, rgba(255,255,255,0) 0%, rgba(0,0,0,0.35) 100%)',
      'modal-overlay': 'rgba(0,0,0,0.8)'
    }
  } as const;

  const bordeaux = {
    hotel_id, name: 'Bordeaux Clássico', is_default: false, tokens: {
      background: '8 20% 97%', foreground: '350 20% 15%',
      card: '8 30% 98%', 'card-foreground': '350 20% 15%',
      popover: '8 30% 98%', 'popover-foreground': '350 20% 15%',
      primary: '350 60% 40%', 'primary-foreground': '0 0% 98%', 'primary-hover': '350 60% 36%', 'primary-light': '350 60% 90%',
      secondary: '355 22% 24%', 'secondary-foreground': '0 0% 98%', 'secondary-hover': '355 22% 20%',
      accent: '8 35% 92%', 'accent-foreground': '350 20% 15%',
      muted: '8 20% 92%', 'muted-foreground': '350 12% 45%',
      success: '145 60% 42%', 'success-foreground': '0 0% 98%',
      warning: '40 90% 55%', 'warning-foreground': '350 20% 15%',
      destructive: '0 72% 52%', 'destructive-foreground': '0 0% 98%',
      border: '8 18% 86%', input: '8 18% 86%', ring: '350 60% 40%',
      'navbar-background': '8 30% 96%',
      'navbar-border': '8 18% 86%',
      'navbar-foreground': '0 0% 98%',
      'footer-background': '8 30% 98%',
      'footer-foreground': '350 20% 15%',
      'gradient-overlay': 'linear-gradient(to bottom, hsla(350,20%,15%,0) 0%, hsla(350,20%,15%,0.7) 100%)',
      'image-overlay': 'linear-gradient(180deg, rgba(255,255,255,0) 0%, rgba(0,0,0,0.35) 100%)',
      'modal-overlay': 'rgba(0,0,0,0.8)'
    }
  } as const;

  const grafite = {
    hotel_id, name: 'Neutro Grafite', is_default: false, tokens: {
      background: '210 10% 97%', foreground: '220 15% 15%',
      card: '210 10% 98%', 'card-foreground': '220 15% 15%',
      popover: '210 10% 98%', 'popover-foreground': '220 15% 15%',
      primary: '220 8% 25%', 'primary-foreground': '0 0% 98%', 'primary-hover': '220 8% 22%', 'primary-light': '220 8% 90%',
      secondary: '220 6% 30%', 'secondary-foreground': '0 0% 98%', 'secondary-hover': '220 6% 26%',
      accent: '220 10% 92%', 'accent-foreground': '220 15% 15%',
      muted: '210 10% 92%', 'muted-foreground': '220 10% 45%',
      success: '145 45% 40%', 'success-foreground': '0 0% 98%',
      warning: '40 85% 55%', 'warning-foreground': '220 15% 15%',
      destructive: '0 70% 50%', 'destructive-foreground': '0 0% 98%',
      border: '210 10% 86%', input: '210 10% 86%', ring: '220 8% 25%',
      'navbar-background': '210 12% 96%',
      'navbar-border': '210 10% 86%',
      'navbar-foreground': '0 0% 98%',
      'footer-background': '210 12% 98%',
      'footer-foreground': '220 15% 15%',
      'gradient-overlay': 'linear-gradient(to bottom, hsla(220,15%,15%,0) 0%, hsla(220,15%,15%,0.7) 100%)',
      'image-overlay': 'linear-gradient(180deg, rgba(255,255,255,0) 0%, rgba(0,0,0,0.35) 100%)',
      'modal-overlay': 'rgba(0,0,0,0.8)'
    }
  } as const;

  return [luxo, azul, esmeralda, bordeaux, grafite];
}
