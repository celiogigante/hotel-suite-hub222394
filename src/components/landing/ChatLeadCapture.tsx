import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Check, Send, Phone, Building2, MapPin } from 'lucide-react';
import { useHotel } from '@/hooks/useHotel';
import functionsApi from '@/lib/functionsApi';

interface Message {
  id: string;
  from: 'bot' | 'me';
  text: string;
}

export default function ChatLeadCapture() {
  const [messages, setMessages] = useState<Message[]>([
    { id: 'm1', from: 'bot', text: 'Olá! Sou seu consultor virtual. Vamos ver se o sistema é ideal para o seu hotel? 😊' },
  ]);
  const [step, setStep] = useState<
    'hotelSize' | 'name' | 'city' | 'contact' | 'summary' | 'done'
  >('hotelSize');
  const [hotelSize, setHotelSize] = useState('');
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [contact, setContact] = useState('');
  const scrollerRef = useRef<HTMLDivElement | null>(null);

  // Load target WhatsApp phone from settings (reuses app logic)
  const { hotelId } = useHotel();
  const [targetPhone, setTargetPhone] = useState<string>('');
  useEffect(() => {
    let active = true;
    const localOverride = (() => {
      try {
        const s = localStorage.getItem('admin_settings');
        if (!s) return '';
        const parsed = JSON.parse(s);
        return typeof parsed?.whatsapp_phone === 'string' ? parsed.whatsapp_phone : '';
      } catch {
        return '';
      }
    })();
    if (localOverride) setTargetPhone(localOverride);
    const load = async () => {
      if (!hotelId) return;
      try {
        const res = await functionsApi.getHotelSettings(hotelId);
        const row = (res && (res as any).data) ? (res as any).data : null;
        if (active && row && typeof row.contact_phone === 'string' && row.contact_phone.trim()) {
          setTargetPhone(row.contact_phone.trim());
        }
      } catch {}
    };
    load();
    return () => { active = false; };
  }, [hotelId]);

  const waUrl = useMemo(() => {
    const raw = (targetPhone || '').replace(/\D+/g, '');
    const target = raw ? (raw.startsWith('55') ? raw : `55${raw}`) : '5566992367509';
    const summary = `Novo lead para sistema de hotel.\nNome: ${name || '-'}\nCidade: ${city || '-'}\nTamanho do hotel: ${hotelSize || '-'}\nContato: ${contact || '-'}\n`;
    const text = encodeURIComponent(summary);
    return `https://wa.me/${target}?text=${text}`;
  }, [targetPhone, name, city, hotelSize, contact]);

  useEffect(() => {
    scrollerRef.current?.scrollTo({ top: scrollerRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages]);

  function append(text: string, from: 'bot' | 'me' = 'me') {
    setMessages((prev) => [...prev, { id: String(Date.now() + Math.random()), from, text }]);
  }

  function chooseSize(size: string) {
    setHotelSize(size);
    append(size);
    setTimeout(() => {
      append('Perfeito! Como você se chama?', 'bot');
      setStep('name');
    }, 300);
  }

  function onSubmitName() {
    if (!name.trim()) return;
    append(name.trim());
    setTimeout(() => {
      append('Cidade/UF do hotel?', 'bot');
      setStep('city');
    }, 300);
  }

  function onSubmitCity() {
    if (!city.trim()) return;
    append(city.trim());
    setTimeout(() => {
      append('Qual telefone WhatsApp para retorno? (ou e-mail)', 'bot');
      setStep('contact');
    }, 300);
  }

  function onSubmitContact() {
    if (!contact.trim()) return;
    append(contact.trim());
    setTimeout(() => {
      append('Ótimo! Resumo pronto. Clique abaixo para continuar no WhatsApp e receber uma proposta personalizada.', 'bot');
      setStep('summary');
    }, 300);
  }

  return (
    <div id="chat" className="flex flex-col h-full">
      <div className="flex items-center gap-2 mb-3">
        <div className="h-3 w-3 rounded-full bg-green-500" />
        <p className="text-sm text-muted-foreground">Atendimento rápido • Horário comercial</p>
      </div>

      <div ref={scrollerRef} className="flex-1 overflow-y-auto space-y-2 pr-1">
        {messages.map((m) => (
          <div key={m.id} className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm shadow ${m.from === 'me' ? 'ml-auto bg-primary text-primary-foreground' : 'bg-muted'}`}>
            {m.text}
          </div>
        ))}
        {step === 'hotelSize' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2">
            <Button variant="outline" className="justify-start" onClick={() => chooseSize('Menos de 20 quartos')}>
              <Building2 className="w-4 h-4 mr-2" /> Menos de 20 quartos
            </Button>
            <Button variant="outline" className="justify-start" onClick={() => chooseSize('Entre 20 e 80 quartos')}>
              <Building2 className="w-4 h-4 mr-2" /> Entre 20 e 80 quartos
            </Button>
            <Button variant="outline" className="justify-start" onClick={() => chooseSize('Mais de 80 quartos')}>
              <Building2 className="w-4 h-4 mr-2" /> Mais de 80 quartos
            </Button>
          </div>
        )}
      </div>

      {step === 'name' && (
        <div className="mt-3 flex items-center gap-2">
          <Input placeholder="Seu nome" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && onSubmitName()} />
          <Button onClick={onSubmitName}><Check className="w-4 h-4" /></Button>
        </div>
      )}

      {step === 'city' && (
        <div className="mt-3 flex items-center gap-2">
          <Input placeholder="Cidade/UF" value={city} onChange={(e) => setCity(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && onSubmitCity()} />
          <Button onClick={onSubmitCity}><MapPin className="w-4 h-4" /></Button>
        </div>
      )}

      {step === 'contact' && (
        <div className="mt-3 flex items-center gap-2">
          <Input placeholder="WhatsApp ou e-mail" value={contact} onChange={(e) => setContact(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && onSubmitContact()} />
          <Button onClick={onSubmitContact}><Phone className="w-4 h-4" /></Button>
        </div>
      )}

      {step === 'summary' && (
        <div className="mt-4">
          <a href={waUrl} target="_blank" rel="noopener noreferrer" className="inline-flex">
            <Button className="w-full">
              Continuar no WhatsApp <Send className="w-4 h-4 ml-2" />
            </Button>
          </a>
        </div>
      )}
    </div>
  );
}
