import React from 'react';
import { toast } from '@/hooks/use-toast';

type Props = { children: React.ReactNode };

type State = { hasError: boolean; error?: Error | null };

export default class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: any) {
    try {
      console.error('ErrorBoundary caught', error, info);
      toast({ title: 'Erro inesperado', description: String(error?.message || 'Erro desconhecido'), variant: 'destructive' });
    } catch (e) {
      // ignore toast failures
      console.error('Failed to show toast for error boundary', e);
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6">
          <div className="max-w-2xl text-center">
            <h2 className="text-2xl font-bold mb-4">Ocorreu um erro inesperado</h2>
            <p className="mb-4">Por favor recarregue a página. Se o problema persistir, verifique o console para mais detalhes.</p>
            <div className="flex justify-center gap-2">
              <button onClick={() => window.location.reload()} className="px-4 py-2 bg-primary text-white rounded">Recarregar</button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
