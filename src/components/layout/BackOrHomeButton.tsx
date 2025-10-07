import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Home } from 'lucide-react';

export default function BackOrHomeButton() {
  const navigate = useNavigate();

  const handleBackOrHome = useCallback(() => {
    try {
      if (typeof window !== 'undefined' && window.history && window.history.length > 1) {
        navigate(-1);
      } else {
        navigate('/');
      }
    } catch {
      navigate('/');
    }
  }, [navigate]);

  return (
    <div className="fixed bottom-6 left-6 z-[60] flex flex-col gap-3">
      <button
        type="button"
        onClick={handleBackOrHome}
        aria-label="Voltar (ou ir para o site)"
        title="Voltar (se possível) ou ir para o site"
        className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/30 hover:bg-primary-hover transition-transform hover:scale-105 focus:outline-none focus:ring-2 focus:ring-primary"
      >
        <ArrowLeft className="w-6 h-6" />
      </button>
      <button
        type="button"
        onClick={() => navigate('/')}
        aria-label="Ir para o site"
        title="Ir para o site"
        className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-secondary text-secondary-foreground shadow-lg shadow-secondary/30 hover:bg-secondary-hover transition-transform hover:scale-105 focus:outline-none focus:ring-2 focus:ring-secondary"
      >
        <Home className="w-6 h-6" />
      </button>
    </div>
  );
}
