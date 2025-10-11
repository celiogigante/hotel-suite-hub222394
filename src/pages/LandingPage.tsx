import Seo from '@/components/Seo';
import WhatsAppChatLead from '@/components/landing/WhatsAppChatLead';

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background">
      <Seo 
        title="Atendimento • Hotel Suite Hub — Fale conosco"
        description="Converse em um fluxo tipo WhatsApp: diga seu nome, tamanho do hotel, cidade e contato para receber uma demonstração personalizada."
        canonical={typeof window !== 'undefined' ? window.location.href : undefined}
      />
      <main>
        <WhatsAppChatLead />
      </main>
    </div>
  );
}
