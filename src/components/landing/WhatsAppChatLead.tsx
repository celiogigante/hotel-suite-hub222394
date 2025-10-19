import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Check, Send, Phone, Building2, User, MapPin, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useHotel } from '@/hooks/useHotel';
import functionsApi from '@/lib/functionsApi';

interface Message {
  id: string;
  from: 'bot' | 'me';
  text: string;
  buttons?: Array<{ label: string; action: () => void }>;
}

type Step = 'initial' | 'response1' | 'name' | 'hotelSize' | 'city' | 'contact' | 'summary' | 'done';

export default function WhatsAppChatLead() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [step, setStep] = useState<Step>('initial');
  const [typing, setTyping] = useState(false);
  const [showModelSite, setShowModelSite] = useState(false);
  const [modelViewType, setModelViewType] = useState<'admin' | 'client' | 'site'>('admin');
  const [name, setName] = useState('');
  const [hotelSize, setHotelSize] = useState('');
  const [city, setCity] = useState('');
  const [contact, setContact] = useState('');
  const [inputValue, setInputValue] = useState('');
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const userInteractedRef = useRef(false);
  const { hotelId } = useHotel();
  const [targetPhone, setTargetPhone] = useState<string>('');

  // Load WhatsApp phone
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

  // Auto-start conversation after 2 seconds
  useEffect(() => {
    const timer = setTimeout(() => {
      startConversation();
    }, 2000);
    return () => clearTimeout(timer);
  }, []);

  // Scroll to bottom
  useEffect(() => {
    scrollerRef.current?.scrollTo({ top: scrollerRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages]);

  // Audio functions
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

  function pick<T>(arr: T[]): T {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function firstName(full: string) {
    return full.trim().split(/\s+/)[0] || full.trim();
  }

  function append(text: string, from: 'bot' | 'me' = 'me', buttons?: Message['buttons']) {
    const id = String(Date.now() + Math.random());
    setMessages((prev) => [...prev, { id, from, text, buttons }]);
    if (from === 'me') playSendSound();
    else playReceiveSound();
  }

  function botTypeThenSay(text: string, delay = 650, buttons?: Message['buttons']) {
    setTyping(true);
    setTimeout(() => {
      setTyping(false);
      append(text, 'bot', buttons);
    }, delay);
  }

  const waUrl = useMemo(() => {
    const raw = (targetPhone || '').replace(/\D+/g, '');
    const target = raw ? (raw.startsWith('55') ? raw : `55${raw}`) : '5566992367509';
    const summary = `Novo lead — Hotel Suite Hub\nNome: ${name || '-'}\nCidade: ${city || '-'}\nTamanho do hotel: ${hotelSize || '-'}\nContato: ${contact || '-'}\n`;
    const text = encodeURIComponent(summary);
    return `https://wa.me/${target}?text=${text}`;
  }, [targetPhone, name, city, hotelSize, contact]);

  function startConversation() {
    setMessages([]);
    setStep('initial');

    const welcomeText = `👋 Oi! Tudo bem?\n\nSou Célio da ConecteTI. Vi que você se interessou em conhecer como aumentar as reservas diretas do seu hotel e simplificar a gestão.\n\nTenho a solução perfeita pra você. Quer que eu te mostre como funciona?`;

    append(welcomeText, 'bot', [
      { label: '✅ Sim, quero ver como funciona!', action: () => handleYesResponse() },
      { label: '👀 Quero ver o sistema funcionando', action: () => handleViewSiteFirst() },
      { label: '❌ Só estou explorando por enquanto', action: () => handleLooking() }
    ]);
  }

  function handleYesResponse() {
    append('✅ Sim, quero ver como funciona!', 'me');
    setStep('response1');

    botTypeThenSay(`Ótimo! 🙌 Você fez a escolha certa.\n\nNosso sistema ajuda hotéis a:\n• Aumentar reservas diretas (sem comissão)\n• Gerenciar tudo em um único painel\n• Enviar notificações automáticas via WhatsApp\n• Aceitar pagamentos de forma segura`, 850);

    setTimeout(() => {
      botTypeThenSay(`Agora vou precisar de algumas informações pra personalizar a solução pro seu hotel. Qual é o seu nome?`, 700);
      setStep('name');
    }, 1800);
  }

  function handleViewSiteFirst() {
    append('👀 Quero ver o site modelo primeiro', 'me');

    botTypeThenSay(`Perfeito 😎\nVou te mostrar o sistema funcionando. Depois você me conta um pouco mais sobre o seu hotel, ok?`, 700);

    setTimeout(() => {
      setModelViewType('admin');
      setShowModelSite(true);
      botTypeThenSay(`Dá uma olhada no painel. Quando voltar, me conta: qual é o seu nome?`, 800);
      setStep('name');
    }, 1400);
  }

  function handleLooking() {
    append('❌ Só estou explorando por enquanto', 'me');

    botTypeThenSay(`Tudo bem! Entendo perfeitamente. 😊\nMas deixa eu ser honesto: praticamente todos os proprietários que exploram o sistema acabam querendo implementar quando vêem na prática como funciona.`, 700);

    setTimeout(() => {
      botTypeThenSay(`Vou mostrar o painel de administração funcionando. Você vai ver como é simple gerenciar tudo, ok?`, 700);
    }, 1450);

    setTimeout(() => {
      botTypeThenSay(`Depois, pra gente prosseguir, qual é o seu nome?`, 600);
      setStep('name');
    }, 2300);
  }

  function handleViewPanel() {
    append('👀 Sim, quero ver o painel modelo', 'me');

    botTypeThenSay(`Perfeito! Deixa eu te mostrar como funciona.`, 600);

    setTimeout(() => {
      setModelViewType('admin');
      setShowModelSite(true);
      botTypeThenSay(`Olha só como é simples. Quando voltar, me diz: qual é o seu nome?`, 800);
      setStep('name');
    }, 1300);
  }

  function handleDirectWhatsApp() {
    append('💬 Prefiro falar direto no WhatsApp', 'me');
    const summary = `Novo lead — Hotel Suite Hub\nNome: ${name || '-'}\nCidade: ${city || '-'}\nTamanho do hotel: ${hotelSize || '-'}\nContato: ${contact || '-'}\n`;
    const target = (targetPhone || '').replace(/\D+/g, '') || '5566992367509';
    const text = encodeURIComponent(summary);
    window.open(`https://wa.me/${target}?text=${text}`, '_blank');
  }

  function handleTalkToSpecialist() {
    append('🎯 Falar com especialista agora', 'me');
    const summary = `Novo lead — Hotel Suite Hub\nNome: ${name || '-'}\nCidade: ${city || '-'}\nTamanho do hotel: ${hotelSize || '-'}\nContato: ${contact || '-'}\nPedido: Falar com especialista agora\n`;
    const target = (targetPhone || '').replace(/\D+/g, '') || '5566992367509';
    const text = encodeURIComponent(summary);
    window.open(`https://wa.me/${target}?text=${text}`, '_blank');
  }

  function handleViewAdminPanel() {
    append('📊 Ver painel admin', 'me');
    setModelViewType('admin');
    setShowModelSite(true);
    botTypeThenSay(`Aqui está o painel de administração. Você consegue gerenciar tudo de um lugar só: quartos, reservas, clientes, pagamentos...`, 800);
  }

  function handleViewClientPanel() {
    append('👥 Ver painel cliente', 'me');
    setModelViewType('client');
    setShowModelSite(true);
    botTypeThenSay(`Veja como fica o site para seus clientes fazerem reservas. Rápido, simples e seguro.`, 800);
  }

  function handleViewWebsite() {
    append('🌐 Ver o site', 'me');
    window.open('/', '_blank');
    botTypeThenSay(`Abri o site em uma nova aba. Quando quiser voltar aqui é só fechar aquela aba.`, 600);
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
    }, 1350);
  }

  function onSend() {
    const value = inputValue.trim();
    if (!value) return;

    if (step === 'name') {
      setName(value);
      append(value, 'me');
      setInputValue('');
      
      botTypeThenSay(`Prazer, ${firstName(value)}! Que bom ter você aqui. 😊`, 650);
      
      setTimeout(() => {
        botTypeThenSay(`Olha só o que nosso sistema oferece:\n\n• Reservas diretas (sem comissão) 🚀\n• Site rápido no celular 📱\n• 3 idiomas (PT/EN/ES) 🌎\n• WhatsApp e Google Maps 📍\n• Painel simples ✅`, 800);
      }, 800);
      
      setTimeout(() => {
        botTypeThenSay('Quantos quartos tem o seu hotel?', 600);
        setStep('hotelSize');
      }, 1750);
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
      }, 1050);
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
      }, 1050);
      return;
    }

    if (step === 'contact') {
      setContact(value);
      append(value, 'me');
      setInputValue('');
      
      botTypeThenSay(`Perfeito! Recebi todos os dados. Vou preparar uma solução personalizada para o seu hotel. 📊`, 700);

      setTimeout(() => {
        botTypeThenSay(`Veja o resumo e escolha a melhor forma de continuar:`, 600);
        setStep('summary');
      }, 1350);
      return;
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#ECE5DD]">
      {/* Top bar like WhatsApp */}
      <header className="sticky top-0 z-10 bg-[#128C7E] text-white shadow-md">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-gradient-to-br from-blue-400 to-blue-600 grid place-items-center shadow-lg">
                <User className="w-5 h-5 text-white" />
              </div>
              <div>
                <div className="text-sm font-semibold leading-none">Célio • ConecteTI</div>
                <div className="text-xs text-white/80 mt-1">🟢 online agora</div>
              </div>
            </div>
            {showModelSite && (
              <button
                onClick={() => setShowModelSite(false)}
                className="text-white hover:bg-white/20 p-2 rounded-full transition"
                aria-label="Fechar modelo"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Chat area */}
      <div className="flex-1 overflow-y-auto">
        <div ref={scrollerRef} className="container mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-3">
          {messages.length === 0 ? (
            <div className="h-full flex items-center justify-center text-center text-muted-foreground py-20">
              <p>Carregando conversa...</p>
            </div>
          ) : (
            messages.map((m) => (
              <div key={m.id} className="space-y-2">
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-2 text-sm shadow-sm animate-in fade-in slide-in-from-bottom-1 ${
                    m.from === 'me'
                      ? 'ml-auto bg-[#DCF8C6] text-gray-800'
                      : 'bg-white text-gray-900'
                  }`}
                >
                  <div className="whitespace-pre-wrap leading-relaxed">{m.text}</div>
                  {m.from === 'me' && (
                    <div className="flex justify-end gap-0.5 mt-1">
                      <Check className="w-3 h-3 text-blue-500" />
                      <Check className="w-3 h-3 text-blue-500" />
                    </div>
                  )}
                </div>
                {m.buttons && (
                  <div className="pl-2 space-y-2 animate-in fade-in slide-in-from-bottom-1">
                    {m.buttons.map((btn, idx) => (
                      <button
                        key={idx}
                        onClick={() => {
                          btn.action();
                        }}
                        className="block w-full text-left px-4 py-3 bg-white border border-gray-300 rounded-2xl text-sm hover:bg-gray-50 transition text-gray-800 font-medium shadow-sm"
                      >
                        {btn.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}

          {typing && (
            <div className="max-w-[60%] rounded-2xl px-4 py-3 text-sm shadow-sm bg-white text-gray-900 inline-flex items-center gap-2">
              <span className="sr-only">Digitando…</span>
              <span className="h-2 w-2 rounded-full bg-gray-400 animate-bounce" style={{ animationDelay: '0ms' }} />
              <span className="h-2 w-2 rounded-full bg-gray-400 animate-bounce" style={{ animationDelay: '120ms' }} />
              <span className="h-2 w-2 rounded-full bg-gray-400 animate-bounce" style={{ animationDelay: '240ms' }} />
            </div>
          )}

          {step === 'hotelSize' && (
            <div className="grid grid-cols-1 gap-2 mt-4 animate-in fade-in slide-in-from-bottom-1">
              <button
                onClick={() => handleQuickSizeSelect('Menos de 20 quartos')}
                className="text-left px-4 py-3 bg-white border border-gray-300 rounded-2xl text-sm hover:bg-gray-50 transition text-gray-800 font-medium shadow-sm flex items-center gap-3"
              >
                <Building2 className="w-4 h-4 flex-shrink-0" /> Menos de 20 quartos
              </button>
              <button
                onClick={() => handleQuickSizeSelect('Entre 20 e 80 quartos')}
                className="text-left px-4 py-3 bg-white border border-gray-300 rounded-2xl text-sm hover:bg-gray-50 transition text-gray-800 font-medium shadow-sm flex items-center gap-3"
              >
                <Building2 className="w-4 h-4 flex-shrink-0" /> Entre 20 e 80 quartos
              </button>
              <button
                onClick={() => handleQuickSizeSelect('Mais de 80 quartos')}
                className="text-left px-4 py-3 bg-white border border-gray-300 rounded-2xl text-sm hover:bg-gray-50 transition text-gray-800 font-medium shadow-sm flex items-center gap-3"
              >
                <Building2 className="w-4 h-4 flex-shrink-0" /> Mais de 80 quartos
              </button>
            </div>
          )}

          {step === 'summary' && (
            <div className="mt-6 animate-in fade-in slide-in-from-bottom-1">
              <div className="rounded-xl border border-gray-300 bg-white p-5 text-sm shadow-sm space-y-4">
                <div>
                  <div className="font-semibold text-gray-900 mb-3">📋 Resumo da sua solicitação:</div>
                  <div className="space-y-2 text-gray-800 text-xs bg-gray-50 p-3 rounded">
                    <div><span className="font-medium">Nome:</span> {name}</div>
                    <div><span className="font-medium">Cidade/UF:</span> {city}</div>
                    <div><span className="font-medium">Tamanho:</span> {hotelSize}</div>
                    <div><span className="font-medium">Contato:</span> {contact}</div>
                  </div>
                </div>

                <div className="border-t pt-4">
                  <div className="text-xs text-gray-600 font-medium mb-3">Próximas opções:</div>
                  <div className="space-y-2">
                    <a href={waUrl} target="_blank" rel="noopener noreferrer" className="block">
                      <Button className="w-full bg-[#25D366] hover:bg-[#20BA5A] text-white font-medium">
                        💬 Continuar no WhatsApp <Send className="w-3 h-3 ml-2" />
                      </Button>
                    </a>
                    <button
                      onClick={() => handleTalkToSpecialist()}
                      className="w-full px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition"
                    >
                      🎯 Falar com especialista agora
                    </button>
                  </div>
                </div>

                <div className="border-t pt-4">
                  <div className="text-xs text-gray-600 font-medium mb-3">Quer explorar o sistema antes?</div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => handleViewAdminPanel()}
                      className="px-3 py-2.5 bg-gradient-to-br from-slate-100 to-slate-200 hover:from-slate-200 hover:to-slate-300 text-gray-800 rounded-lg text-xs font-medium transition"
                    >
                      📊 Painel Admin
                    </button>
                    <button
                      onClick={() => handleViewClientPanel()}
                      className="px-3 py-2.5 bg-gradient-to-br from-slate-100 to-slate-200 hover:from-slate-200 hover:to-slate-300 text-gray-800 rounded-lg text-xs font-medium transition"
                    >
                      👥 Painel Cliente
                    </button>
                    <button
                      onClick={() => handleViewWebsite()}
                      className="px-3 py-2.5 bg-gradient-to-br from-slate-100 to-slate-200 hover:from-slate-200 hover:to-slate-300 text-gray-800 rounded-lg text-xs font-medium transition"
                    >
                      🌐 Site
                    </button>
                    <button
                      onClick={() => { append('💬 Prefiro falar direto no WhatsApp', 'me'); handleDirectWhatsApp(); }}
                      className="px-3 py-2.5 bg-gradient-to-br from-slate-100 to-slate-200 hover:from-slate-200 hover:to-slate-300 text-gray-800 rounded-lg text-xs font-medium transition"
                    >
                      💬 WhatsApp
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom input */}
      {step !== 'summary' && step !== 'initial' && (
        <div className="sticky bottom-0 bg-[#ECE5DD] border-t border-gray-300 shadow-lg">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-3">
            <div className="flex items-center gap-2">
              <Input
                placeholder={
                  step === 'name' ? 'Seu nome'
                  : step === 'hotelSize' ? 'Ex.: 25 quartos (ou use os botões)'
                  : step === 'city' ? 'Curitiba/PR'
                  : step === 'contact' ? '(11) 99999-9999 ou seu@email.com'
                  : 'Digite sua mensagem'
                }
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onFocus={() => { userInteractedRef.current = true; ensureAudio(); }}
                onKeyDown={(e) => { userInteractedRef.current = true; if (e.key === 'Enter') onSend(); }}
                className="bg-white border border-gray-300 rounded-full"
              />
              <Button
                onClick={onSend}
                aria-label="Enviar mensagem"
                className="bg-[#128C7E] hover:bg-[#0d6b63] text-white rounded-full p-2 h-10 w-10 flex items-center justify-center flex-shrink-0"
              >
                <Send className="w-4 h-4" />
              </Button>
            </div>
            {step === 'city' && (
              <div className="flex items-center gap-2 text-xs text-muted-foreground mt-2">
                <MapPin className="w-3.5 h-3.5" /> Informe a cidade e estado
              </div>
            )}
            {step === 'contact' && (
              <div className="flex items-center gap-2 text-xs text-muted-foreground mt-2">
                <Phone className="w-3.5 h-3.5" /> WhatsApp com DDD ou e-mail
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal - Site Modelo */}
      <Dialog open={showModelSite} onOpenChange={setShowModelSite}>
        <DialogContent className="max-w-full h-screen max-h-screen p-0 border-0 rounded-0">
          <DialogTitle className="sr-only">
            {modelViewType === 'admin' ? 'Painel Admin' : modelViewType === 'client' ? 'Painel Cliente' : 'Site'} - Hotel Suite Hub
          </DialogTitle>
          <iframe
            src={modelViewType === 'admin' ? '/admin' : modelViewType === 'client' ? '/' : '/'}
            className="w-full h-full border-0"
            title={`${modelViewType === 'admin' ? 'Painel Admin' : modelViewType === 'client' ? 'Painel Cliente' : 'Site'} - Hotel Suite Hub`}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
