import { useEffect, useState, useCallback, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useHotel } from '@/hooks/useHotel';

interface Notification {
  id: string;
  hotel_id: string;
  reservation_id?: string;
  provider: string;
  template: string;
  to_email?: string;
  status: 'queued' | 'sent' | 'failed';
  payload: any;
  created_at: string;
}

interface NotificationSound {
  play: () => void;
  stop: () => void;
}

export const useNotifications = () => {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();
  const { hotelId } = useHotel();

  const DAY_MS = 24 * 60 * 60 * 1000;
  const [clearedAt, setClearedAt] = useState<number>(() => {
    try { return Number(localStorage.getItem('rt_notifications_cleared_at') || '0'); } catch { return 0; }
  });
  const cleanupTimer = useRef<number | null>(null);

  // Sound presets (10 simple tones/patterns)
  const SOUND_PRESETS = [
    { key: 'beep-1', label: 'Beep 1', pattern: [{ t: 0, f: 880, d: 120 }] },
    { key: 'beep-2', label: 'Beep 2', pattern: [{ t: 0, f: 660, d: 140 }] },
    { key: 'chime-1', label: 'Chime 1', pattern: [{ t: 0, f: 880, d: 80 }, { t: 90, f: 1320, d: 120 }] },
    { key: 'chime-2', label: 'Chime 2', pattern: [{ t: 0, f: 720, d: 100 }, { t: 110, f: 960, d: 100 }] },
    { key: 'ping-1', label: 'Ping 1', pattern: [{ t: 0, f: 1200, d: 60 }] },
    { key: 'ping-2', label: 'Ping 2', pattern: [{ t: 0, f: 1400, d: 60 }, { t: 80, f: 1600, d: 60 }] },
    { key: 'tone-1', label: 'Tone 1', pattern: [{ t: 0, f: 440, d: 180 }] },
    { key: 'tone-2', label: 'Tone 2', pattern: [{ t: 0, f: 330, d: 180 }] },
    { key: 'alert-1', label: 'Alert 1', pattern: [{ t: 0, f: 520, d: 80 }, { t: 90, f: 440, d: 80 }] },
    { key: 'alert-2', label: 'Alert 2', pattern: [{ t: 0, f: 720, d: 60 }, { t: 70, f: 560, d: 60 }, { t: 140, f: 720, d: 60 }] },
  ];

  const [selectedSound, setSelectedSound] = useState<string>(() => {
    try { return localStorage.getItem('rt_notifications_sound') || SOUND_PRESETS[0].key; } catch { return SOUND_PRESETS[0].key; }
  });

  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try { const v = localStorage.getItem('rt_notifications_sound_enabled'); return v === null ? true : v === '1'; } catch { return true; }
  });

  useEffect(() => {
    try { localStorage.setItem('rt_notifications_sound', selectedSound); } catch {}
  }, [selectedSound]);

  useEffect(() => {
    try { localStorage.setItem('rt_notifications_sound_enabled', soundEnabled ? '1' : '0'); } catch {}
  }, [soundEnabled]);

  const playPreset = useCallback((key: string) => {
    try {
      const preset = SOUND_PRESETS.find(p => p.key === key) || SOUND_PRESETS[0];
      const AudioCtx = (window as any).AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const gain = ctx.createGain();
      gain.connect(ctx.destination);
      gain.gain.value = 0.15;
      preset.pattern.forEach(({ t, f, d }) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, ctx.currentTime + t / 1000);
        osc.connect(gain);
        osc.start(ctx.currentTime + t / 1000);
        osc.stop(ctx.currentTime + (t + d) / 1000 + 0.02);
      });
      // close context after max duration
      const total = Math.max(...preset.pattern.map(p => p.t + p.d));
      setTimeout(() => { try { ctx.close(); } catch {} }, total + 200);
    } catch (e) {
      console.warn('playPreset failed', e);
    }
  }, []);

  // Load initial notifications
  const loadNotifications = useCallback(async (showAll = false) => {
    if (!hotelId) return;

    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('hotel_id', hotelId)
        .order('created_at', { ascending: false })
        .limit(200);

      if (error) throw error;

      if (showAll) {
        setNotifications(data || []);
        const unread = (data || []).filter(n => n.status === 'sent').length;
        setUnreadCount(unread);
      } else {
        const cutoff = Date.now() - DAY_MS;
        const floor = Math.max(clearedAt || 0, cutoff);
        const filtered = (data || []).filter(n => new Date(n.created_at).getTime() > floor);
        setNotifications(filtered);
        const unread = filtered.filter(n => n.status === 'sent').length;
        setUnreadCount(unread);
      }
    } catch (error: any) {
      console.error('Error loading notifications:', error);
      toast({
        title: 'Erro ao carregar notificações',
        description: error.message,
        variant: 'destructive'
      });
    } finally {
      setLoading(false);
    }
  }, [hotelId, toast, clearedAt]);

  // Subscribe to real-time notifications
  useEffect(() => {
    if (!hotelId) return;

    const channel = supabase
      .channel('notifications-changes')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `hotel_id=eq.${hotelId}`
        },
        (payload) => {
          const n = payload.new as Notification;
          const cutoff = Date.now() - DAY_MS;
          const floor = Math.max(clearedAt || 0, cutoff);
          if (new Date(n.created_at).getTime() <= floor) return;

          setNotifications(prev => [n, ...prev].slice(0, 200));
          setUnreadCount(prev => prev + (n.status === 'sent' ? 1 : 0));

          // play selected sound if enabled
          if (soundEnabled) playPreset(selectedSound);

          if (
            n.template === 'reservation_confirmation' ||
            n.template === 'reservation_admin_confirmation' ||
            n.template === 'reservation_customer_confirmation'
          ) {
            toast({
              title: '🔔 Nova Reserva!',
              description: `Reserva recebida para ${n.to_email || (n as any)?.payload?.customer_name || 'cliente'}`,
              duration: 5000,
            });
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'notifications',
          filter: `hotel_id=eq.${hotelId}`
        },
        (payload) => {
          const updated = payload.new as Notification;
          setNotifications(prev => prev.map(n => n.id === updated.id ? updated : n));
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [hotelId, playPreset, toast, clearedAt, selectedSound]);

  // Load notifications when hotelId changes
  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  // Periodic cleanup so items older than 24h fall off automatically
  useEffect(() => {
    if (cleanupTimer.current) window.clearInterval(cleanupTimer.current);
    cleanupTimer.current = window.setInterval(() => {
      const cutoff = Date.now() - DAY_MS;
      const floor = Math.max(clearedAt || 0, cutoff);
      setNotifications(prev => prev.filter(n => new Date(n.created_at).getTime() > floor));
    }, 60_000);
    return () => { if (cleanupTimer.current) window.clearInterval(cleanupTimer.current); };
  }, [clearedAt]);

  const markAsRead = useCallback(() => {
    setUnreadCount(0);
  }, []);

  const clearRealtime = useCallback(() => {
    const now = Date.now();
    try { localStorage.setItem('rt_notifications_cleared_at', String(now)); } catch {}
    setClearedAt(now);
    setNotifications([]);
    setUnreadCount(0);
  }, []);

  const playNotificationSound = useCallback(() => {
    if (soundEnabled) playPreset(selectedSound);
  }, [playPreset, selectedSound, soundEnabled]);

  const testSound = useCallback((key: string) => {
    playPreset(key);
  }, [playPreset]);

  // Expose a global helper so UI select can test sound synchronously
  useEffect(() => {
    try { (window as any).__testNotifSound = testSound; } catch {}
    return () => { try { delete (window as any).__testNotifSound; } catch {} };
  }, [testSound]);

  return {
    notifications,
    unreadCount,
    loading,
    loadNotifications,
    markAsRead,
    clearRealtime,
    playNotificationSound,
    testSound,
    availableSounds: SOUND_PRESETS.map(s => ({ key: s.key, label: s.label })),
    selectedSound,
    setSelectedSound,
    soundEnabled,
    setSoundEnabled,
  };
};
