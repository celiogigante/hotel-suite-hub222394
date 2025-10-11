import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Check, Send, Phone, Building2, User, MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useHotel } from '@/hooks/useHotel';
import functionsApi from '@/lib/functionsApi';

interface Message {
  id: string;
  from: 'bot' | 'me';
  text: string;
}

type Step = 'name' | 'hotelSize' | 'city' | 'contact' | 'summary' | 'done';

export default function WhatsAppChatLead() {
  const [messages, setMessages] = useState<Message[]>([
    { id: 'm0', from: 'bot', text: 'Olá! Que bom ter você aqui 😊 Sou do time Hotel Suite Hub.' },
    { id: 'm1', from: 'bot', text: 'Pra começarmos: qual é o seu nome?' },
  ]);
  const [step, setStep] = useState<Step>('name');
const [typing, setTyping] = useState(false);
const [ephemeralCtaId, setEphemeralCtaId] = useState<string | null>(null);
const ctaTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function botTypeThenSay(text: string, delay = 650) {
  setTyping(true);
  setTimeout(() => {
    setTyping(false);
    append(text, 'bot');
  }, delay);
}
  const audioCtxRef = useRef<AudioContext | null>(null);
  const userInteractedRef = useRef(false);

  function ensureAudio() {
    if (typeof window === 'undefined') return;
    if (!audioCtxRef.current) {
      const Ctx = (window as any).AudioContext || (window as any).webkitAudioContext;
      if (Ctx) audioCtxRef.current = new Ctx();
    }
    if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume();
    }
  }
  function beep(frequency: number, duration = 0.09) {
    if (!userInteractedRef.current) return;
    ensureAudio();
    const ctx = audioCtxRef.current;
    if (!ctx) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.value = frequency;
    o.connect(g);
    g.connect(ctx.destination);
    const now = ctx.currentTime;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.2, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    o.start();
    o.stop(now + duration);
  }
  const playSendSound = () => beep(880, 0.07);
  const playReceiveSound = () => beep(440, 0.09);
  const [name, setName] = useState('');
  const [hotelSize, setHotelSize] = useState('');
  const [city, setCity] = useState('');
  const [contact, setContact] = useState('');
  const [inputValue, setInputValue] = useState('');
  const scrollerRef = useRef<HTMLDivElement | null>(null);

  // Load target WhatsApp phone from settings (same logic as ChatLeadCapture)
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
    const summary = `Novo lead — Hotel Suite Hub\nNome: ${name || '-'}\nCidade: ${city || '-'}\nTamanho do hotel: ${hotelSize || '-'}\nContato: ${contact || '-'}\n`;
    const text = encodeURIComponent(summary);
    return `https://wa.me/${target}?text=${text}`;
  }, [targetPhone, name, city, hotelSize, contact]);

  useEffect(() => {
    scrollerRef.current?.scrollTo({ top: scrollerRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages]);

  function append(text: string, from: 'bot' | 'me' = 'me') {
    const id = String(Date.now() + Math.random());
    setMessages((prev) => [...prev, { id, from, text }]);
    if (from === 'me') playSendSound(); else playReceiveSound();
    if (from === 'bot') {
      if (ctaTimerRef.current) clearTimeout(ctaTimerRef.current);
      setEphemeralCtaId(id);
      ctaTimerRef.current = setTimeout(() => setEphemeralCtaId(null), 6500);
    }
  }

  function handleQuickSizeSelect(size: string) {
    setHotelSize(size);
    append(size, 'me');
    const sizeMsg = size.includes('Menos')
      ? 'Ótimo! Mesmo com poucos quartos dá pra aumentar bastante as reservas diretas com um site rápido e claro. 😉'
      : size.includes('Mais')
      ? 'Uau, hotel grande! Organização e reserva direta fazem muita diferença nesse porte. 🚀'
      : 'Legal! Com esse porte dá pra ver resultado rápido com reserva direta e WhatsApp. 🙌';
    botTypeThenSay(sizeMsg, 700);
    setTimeout(() => {
      botTypeThenSay(`E em qual cidade/UF fica o seu hotel, ${firstName(name)}?`, 600);
      setStep('city');
    }, 850);
  }

  function firstName(full: string) {
    return full.trim().split(/\s+/)[0] || full.trim();
  }

  function onSend() {
    const value = inputValue.trim();
    if (!value) return;

    if (step === 'name') {
      setName(value);
      append(value, 'me');
      setInputValue('');
      botTypeThenSay(`Prazer, ${firstName(value)}! Que bom ter você aqui.`, 650);
      setTimeout(() => {
        botTypeThenSay(`Olha como isso te ajuda:\n\n• Reservas diretas (sem comissão) 🚀\n• Site rápido no celular 📱\n• 3 idiomas (PT/EN/ES) 🌎\n• WhatsApp e Google Maps 📍\n• Painel simples ✅`, 800);
      }, 750);
      setTimeout(() => {
        botTypeThenSay('Quantos quartos tem o seu hotel?', 600);
        setStep('hotelSize');
      }, 1700);
      return;
    }

    if (step === 'hotelSize') {
      setHotelSize(value);
      append(value, 'me');
      setInputValue('');
      const sizeMsg = value.match(/\d+/)
        ? `Perfeito! Com cerca de ${value.match(/\d+/)![0]} quartos dá para otimizar bem a ocupação.`
        : 'Perfeito! Dá para otimizar bem a ocupação com reserva direta.';
      botTypeThenSay(sizeMsg, 650);
      setTimeout(() => {
        botTypeThenSay(`Em qual cidade/UF fica o seu hotel, ${firstName(name)}?`, 600);
        setStep('city');
      }, 900);
      return;
    }

    if (step === 'city') {
      setCity(value);
      append(value, 'me');
      setInputValue('');
      const cityText = value;
      const empathyOptions = [
        `Nossa, já passei por aí há alguns anos. Adorei a vibe de ${cityText}!`,
        `Amo ${cityText}! Sempre recomendo para quem curte viajar. ✈️`,
        `${cityText} está na minha lista há tempo. Morro de vontade de conhecer!`,
        `Que delícia ${cityText}! Boas memórias por aí. 😊`,
      ];
      botTypeThenSay(pick(empathyOptions), 700);
      setTimeout(() => {
        botTypeThenSay('Qual telefone WhatsApp para retorno? (ou e-mail)', 600);
        setStep('contact');
      }, 900);
      return;
    }

    if (step === 'contact') {
      setContact(value);
      append(value, 'me');
      setInputValue('');
      botTypeThenSay(`Perfeito, ${firstName(name)}! Vou preparar uma demonstração com base no seu hotel em ${city}.`, 700);
      setTimeout(() => {
        botTypeThenSay('Veja o resumo e clique abaixo para continuar no WhatsApp. 👍', 600);
        setStep('summary');
      }, 900);
      setTimeout(() => {
        botTypeThenSay('Também posso te apresentar melhor as opções. Toque para ver a página de vendas. 👇', 650);
      }, 1600);
      return;
    }
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top bar like WhatsApp */}
      <header className="sticky top-0 z-10 bg-[#128C7E] text-white">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-3">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-full bg-white/20 grid place-items-center">
              <User className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-semibold leading-none">Atendimento • Hotel Suite Hub</div>
              <div className="text-xs text-white/80 mt-1">online agora</div>
            </div>
          </div>
        </div>
      </header>

      {/* Chat area */}
      <div className="flex-1 overflow-y-auto bg-[length:8px_8px] bg-[radial-gradient(circle,_rgba(0,0,0,0.04)_1px,_transparent_1px)]">
        <div ref={scrollerRef} className="container mx-auto px-4 sm:px-6 lg:px-8 py-4 space-y-2">
          {messages.map((m) => (
            <div key={m.id} className="space-y-1">
              <div className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm shadow animate-in fade-in slide-in-from-bottom-1 ${m.from === 'me' ? 'ml-auto bg-[#DCF8C6] text-black' : 'bg-white dark:bg-muted'} border`}>
                {m.text}
              </div>
              {m.from === 'bot' && m.id === ephemeralCtaId && (
                <div className="pl-1 animate-in fade-in slide-in-from-bottom-1">
                  <Link to="/landing-classica" className="inline-flex">
                    <Button size="sm" variant="ghost" className="rounded-full px-3 py-1 text-xs" aria-label="Ver hotel modelo">Ver hotel modelo</Button>
                  </Link>
                </div>
              )}
            </div>
          ))}

          {typing && (
            <div className="max-w-[60%] rounded-2xl px-3 py-2 text-sm shadow bg-white dark:bg-muted border inline-flex items-center gap-1">
              <span className="sr-only">Digitando…</span>
              <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/70 animate-bounce" style={{ animationDelay: '0ms' }} />
              <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/70 animate-bounce" style={{ animationDelay: '120ms' }} />
              <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/70 animate-bounce" style={{ animationDelay: '240ms' }} />
            </div>
          )}

          {step === 'hotelSize' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-2 animate-in fade-in slide-in-from-bottom-1">
                <Button variant="outline" className="justify-start" onClick={() => handleQuickSizeSelect('Menos de 20 quartos')}>
                  <Building2 className="w-4 h-4 mr-2" /> Menos de 20 quartos
                </Button>
                <Button variant="outline" className="justify-start" onClick={() => handleQuickSizeSelect('Entre 20 e 80 quartos')}>
                  <Building2 className="w-4 h-4 mr-2" /> Entre 20 e 80 quartos
                </Button>
                <Button variant="outline" className="justify-start" onClick={() => handleQuickSizeSelect('Mais de 80 quartos')}>
                  <Building2 className="w-4 h-4 mr-2" /> Mais de 80 quartos
                </Button>
              </div>
            </>
          )}

          {step === 'summary' && (
            <div className="mt-3">
              <div className="rounded-xl border bg-card p-4 text-sm">
                <div><span className="font-medium">Nome:</span> {name || '-'}</div>
                <div className="mt-1"><span className="font-medium">Cidade/UF:</span> {city || '-'}</div>
                <div className="mt-1"><span className="font-medium">Tamanho do hotel:</span> {hotelSize || '-'}</div>
                <div className="mt-1"><span className="font-medium">Contato:</span> {contact || '-'}</div>
                <a href={waUrl} target="_blank" rel="noopener noreferrer" className="inline-flex mt-3">
                  <Button className="w-full">
                    Continuar no WhatsApp <Send className="w-4 h-4 ml-2" />
                  </Button>
                </a>
                <div className="mt-2 text-muted-foreground">Ou, se preferir, posso te apresentar melhor as opções na nossa página de vendas.</div>
                <Link to="/landing-classica" className="inline-flex mt-2">
                  <Button variant="outline" className="w-full">Ver página de vendas</Button>
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom input like WhatsApp */}
      <div className="sticky bottom-0 bg-background border-t">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-3">
          <div className="flex items-center gap-2">
            <Input
              placeholder={
                step === 'name' ? 'Seu nome'
                : step === 'hotelSize' ? 'Ex.: 25 quartos'
                : step === 'city' ? 'Cidade/UF do hotel'
                : step === 'contact' ? 'Seu WhatsApp ou e-mail'
                : 'Digite sua mensagem'
              }
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onFocus={() => { userInteractedRef.current = true; ensureAudio(); }}
              onKeyDown={(e) => { userInteractedRef.current = true; if (e.key === 'Enter') onSend(); }}
            />
            <Button onClick={onSend} aria-label="Enviar mensagem"><Send className="w-4 h-4" /></Button>
          </div>
          {step === 'city' && (
            <div className="flex items-center gap-2 text-xs text-muted-foreground mt-2">
              <MapPin className="w-3.5 h-3.5" /> Informe a cidade e estado. Ex.: Curitiba/PR
            </div>
          )}
          {step === 'contact' && (
            <div className="flex items-center gap-2 text-xs text-muted-foreground mt-2">
              <Phone className="w-3.5 h-3.5" /> Pode ser WhatsApp com DDD ou e-mail.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
