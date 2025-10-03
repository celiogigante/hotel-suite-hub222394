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
  const [sound, setSound] = useState<NotificationSound | null>(null);
  const { toast } = useToast();
  const { hotelId } = useHotel();

  const DAY_MS = 24 * 60 * 60 * 1000;
  const [clearedAt, setClearedAt] = useState<number>(() => {
    try { return Number(localStorage.getItem('rt_notifications_cleared_at') || '0'); } catch { return 0; }
  });
  const cleanupTimer = useRef<number | null>(null);

  // Initialize notification sound
  useEffect(() => {
    const audio = new Audio();
    // Using a data URL for a simple notification beep
    audio.src = 'data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQoGAACBhYqFbF1fdJivrJBhNjVgodDbq2EcBj+a2/LDciUFLIHO8tiJNwgZaLvt559NEAxQp+PwtmMcBjiR1/LMeSwFJHfH8N2QQAoUXrTp66hVFApGn+DyvmASJofU8+KOSAQXZ';
    
    const notificationSound: NotificationSound = {
      play: () => {
        audio.currentTime = 0;
        audio.play().catch(err => console.log('Cannot play sound:', err));
      },
      stop: () => {
        audio.pause();
        audio.currentTime = 0;
      }
    };
    
    setSound(notificationSound);
  }, []);

  // Load initial notifications
  const loadNotifications = useCallback(async () => {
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

      const cutoff = Date.now() - DAY_MS;
      const floor = Math.max(clearedAt || 0, cutoff);
      const filtered = (data || []).filter(n => new Date(n.created_at).getTime() > floor);
      setNotifications(filtered);

      const unread = filtered.filter(n => n.status === 'sent').length;
      setUnreadCount(unread);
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

          if (sound) {
            sound.play();
          }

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
  }, [hotelId, sound, toast, clearedAt]);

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
    if (sound) {
      sound.play();
    }
  }, [sound]);

  return {
    notifications,
    unreadCount,
    loading,
    loadNotifications,
    markAsRead,
    clearRealtime,
    playNotificationSound
  };
};
