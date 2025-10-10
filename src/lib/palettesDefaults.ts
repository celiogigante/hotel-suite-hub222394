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
      'navbar-background': '210 15% 8%', 'navbar-border': '210 15% 18%', 'navbar-foreground': '0 0% 98%',
      'footer-background': '210 15% 10%', 'footer-foreground': '40 20% 95%',
      'gradient-overlay': 'linear-gradient(to bottom, hsla(210,15%,15%,0) 0%, hsla(210,15%,15%,0.75) 100%)',
      'image-overlay': 'linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.5) 100%)',
      'modal-overlay': 'rgba(0,0,0,0.8)'
    }
  } as const;

  const azul = {
    hotel_id, name: 'Oceano Profundo', is_default: false, tokens: {
      background: '210 40% 98%', foreground: '210 35% 12%',
      card: '210 45% 97%', 'card-foreground': '210 35% 12%',
      popover: '210 45% 97%', 'popover-foreground': '210 35% 12%',
      primary: '210 85% 48%', 'primary-foreground': '0 0% 100%', 'primary-hover': '210 85% 42%', 'primary-light': '210 85% 88%',
      secondary: '205 70% 55%', 'secondary-foreground': '0 0% 100%', 'secondary-hover': '205 70% 48%',
      accent: '200 60% 92%', 'accent-foreground': '210 35% 12%',
      muted: '210 30% 94%', 'muted-foreground': '210 20% 50%',
      success: '160 65% 45%', 'success-foreground': '0 0% 100%',
      warning: '35 95% 60%', 'warning-foreground': '35 20% 15%',
      destructive: '0 75% 55%', 'destructive-foreground': '0 0% 100%',
      border: '210 25% 85%', input: '210 25% 85%', ring: '210 85% 48%',
      'navbar-background': '210 50% 12%', 'navbar-border': '210 40% 20%', 'navbar-foreground': '210 40% 98%',
      'footer-background': '210 45% 14%', 'footer-foreground': '210 40% 96%',
      'gradient-overlay': 'linear-gradient(to bottom, hsla(210,35%,12%,0) 0%, hsla(210,35%,12%,0.8) 100%)',
      'image-overlay': 'linear-gradient(180deg, rgba(0,40,80,0) 0%, rgba(0,40,80,0.6) 100%)',
      'modal-overlay': 'rgba(0,20,40,0.85)'
    }
  } as const;

  const esmeralda = {
    hotel_id, name: 'Floresta Tropical', is_default: false, tokens: {
      background: '150 35% 97%', foreground: '155 30% 15%',
      card: '150 40% 96%', 'card-foreground': '155 30% 15%',
      popover: '150 40% 96%', 'popover-foreground': '155 30% 15%',
      primary: '160 70% 42%', 'primary-foreground': '0 0% 100%', 'primary-hover': '160 70% 36%', 'primary-light': '160 70% 88%',
      secondary: '165 60% 50%', 'secondary-foreground': '0 0% 100%', 'secondary-hover': '165 60% 44%',
      accent: '145 50% 90%', 'accent-foreground': '155 30% 15%',
      muted: '150 25% 92%', 'muted-foreground': '155 18% 48%',
      success: '145 75% 45%', 'success-foreground': '0 0% 100%',
      warning: '45 90% 58%', 'warning-foreground': '45 20% 15%',
      destructive: '0 72% 54%', 'destructive-foreground': '0 0% 100%',
      border: '150 20% 84%', input: '150 20% 84%', ring: '160 70% 42%',
      'navbar-background': '155 40% 12%', 'navbar-border': '155 30% 22%', 'navbar-foreground': '150 35% 97%',
      'footer-background': '155 35% 14%', 'footer-foreground': '150 30% 95%',
      'gradient-overlay': 'linear-gradient(to bottom, hsla(155,30%,15%,0) 0%, hsla(155,30%,15%,0.75) 100%)',
      'image-overlay': 'linear-gradient(180deg, rgba(0,50,30,0) 0%, rgba(0,50,30,0.55) 100%)',
      'modal-overlay': 'rgba(0,30,20,0.82)'
    }
  } as const;

  const roxo = {
    hotel_id, name: 'Violeta Premium', is_default: false, tokens: {
      background: '270 30% 98%', foreground: '270 25% 14%',
      card: '270 35% 96%', 'card-foreground': '270 25% 14%',
      popover: '270 35% 96%', 'popover-foreground': '270 25% 14%',
      primary: '270 75% 55%', 'primary-foreground': '0 0% 100%', 'primary-hover': '270 75% 48%', 'primary-light': '270 75% 90%',
      secondary: '280 65% 62%', 'secondary-foreground': '0 0% 100%', 'secondary-hover': '280 65% 55%',
      accent: '265 55% 92%', 'accent-foreground': '270 25% 14%',
      muted: '270 20% 93%', 'muted-foreground': '270 15% 48%',
      success: '150 65% 45%', 'success-foreground': '0 0% 100%',
      warning: '40 92% 58%', 'warning-foreground': '40 20% 15%',
      destructive: '0 72% 55%', 'destructive-foreground': '0 0% 100%',
      border: '270 18% 86%', input: '270 18% 86%', ring: '270 75% 55%',
      'navbar-background': '270 40% 10%', 'navbar-border': '270 30% 18%', 'navbar-foreground': '270 30% 97%',
      'footer-background': '270 35% 12%', 'footer-foreground': '270 25% 95%',
      'gradient-overlay': 'linear-gradient(to bottom, hsla(270,25%,14%,0) 0%, hsla(270,25%,14%,0.78) 100%)',
      'image-overlay': 'linear-gradient(180deg, rgba(40,0,60,0) 0%, rgba(40,0,60,0.58) 100%)',
      'modal-overlay': 'rgba(30,0,50,0.83)'
    }
  } as const;

  const coral = {
    hotel_id, name: 'Sunset Coral', is_default: false, tokens: {
      background: '15 35% 98%', foreground: '15 28% 15%',
      card: '15 40% 96%', 'card-foreground': '15 28% 15%',
      popover: '15 40% 96%', 'popover-foreground': '15 28% 15%',
      primary: '15 85% 62%', 'primary-foreground': '0 0% 100%', 'primary-hover': '15 85% 55%', 'primary-light': '15 85% 90%',
      secondary: '355 75% 58%', 'secondary-foreground': '0 0% 100%', 'secondary-hover': '355 75% 50%',
      accent: '20 60% 92%', 'accent-foreground': '15 28% 15%',
      muted: '15 25% 93%', 'muted-foreground': '15 18% 48%',
      success: '155 65% 45%', 'success-foreground': '0 0% 100%',
      warning: '40 92% 58%', 'warning-foreground': '40 20% 15%',
      destructive: '0 75% 56%', 'destructive-foreground': '0 0% 100%',
      border: '15 20% 85%', input: '15 20% 85%', ring: '15 85% 62%',
      'navbar-background': '15 40% 12%', 'navbar-border': '15 30% 20%', 'navbar-foreground': '15 35% 97%',
      'footer-background': '15 35% 14%', 'footer-foreground': '15 30% 95%',
      'gradient-overlay': 'linear-gradient(to bottom, hsla(15,28%,15%,0) 0%, hsla(15,28%,15%,0.76) 100%)',
      'image-overlay': 'linear-gradient(180deg, rgba(60,20,0,0) 0%, rgba(60,20,0,0.52) 100%)',
      'modal-overlay': 'rgba(40,10,0,0.81)'
    }
  } as const;

  const grafite = {
    hotel_id, name: 'Elegância Minimalista', is_default: false, tokens: {
      background: '220 12% 97%', foreground: '220 18% 16%',
      card: '220 15% 96%', 'card-foreground': '220 18% 16%',
      popover: '220 15% 96%', 'popover-foreground': '220 18% 16%',
      primary: '220 15% 28%', 'primary-foreground': '0 0% 98%', 'primary-hover': '220 15% 24%', 'primary-light': '220 15% 88%',
      secondary: '220 12% 35%', 'secondary-foreground': '0 0% 98%', 'secondary-hover': '220 12% 30%',
      accent: '220 12% 91%', 'accent-foreground': '220 18% 16%',
      muted: '220 10% 92%', 'muted-foreground': '220 12% 46%',
      success: '150 50% 42%', 'success-foreground': '0 0% 98%',
      warning: '40 88% 56%', 'warning-foreground': '40 20% 15%',
      destructive: '0 68% 52%', 'destructive-foreground': '0 0% 98%',
      border: '220 12% 84%', input: '220 12% 84%', ring: '220 15% 28%',
      'navbar-background': '220 18% 10%', 'navbar-border': '220 15% 18%', 'navbar-foreground': '220 12% 96%',
      'footer-background': '220 16% 12%', 'footer-foreground': '220 12% 94%',
      'gradient-overlay': 'linear-gradient(to bottom, hsla(220,18%,16%,0) 0%, hsla(220,18%,16%,0.72) 100%)',
      'image-overlay': 'linear-gradient(180deg, rgba(30,35,45,0) 0%, rgba(30,35,45,0.48) 100%)',
      'modal-overlay': 'rgba(20,25,35,0.80)'
    }
  } as const;

  return [luxo, azul, esmeralda, roxo, coral, grafite];
}
