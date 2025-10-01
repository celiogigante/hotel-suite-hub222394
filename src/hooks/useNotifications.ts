import { useEffect, useState, useCallback } from 'react';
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
        .limit(50);
      
      if (error) throw error;
      
      setNotifications(data || []);
      // Count unread (created in last 24 hours and status 'sent')
      const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const unread = (data || []).filter(n => 
        n.created_at > dayAgo && n.status === 'sent'
      ).length;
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
  }, [hotelId, toast]);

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
          const newNotification = payload.new as Notification;
          
          setNotifications(prev => [newNotification, ...prev.slice(0, 49)]);
          setUnreadCount(prev => prev + 1);
          
          // Play notification sound
          if (sound) {
            sound.play();
          }
          
          // Show toast notification for new reservations (support admin/customer templates)
          if (
            newNotification.template === 'reservation_confirmation' ||
            newNotification.template === 'reservation_admin_confirmation' ||
            newNotification.template === 'reservation_customer_confirmation'
          ) {
            toast({
              title: '🔔 Nova Reserva!',
              description: `Reserva recebida para ${newNotification.to_email || (newNotification as any)?.payload?.customer_name || 'cliente'}`,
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
          const updatedNotification = payload.new as Notification;
          setNotifications(prev => 
            prev.map(n => n.id === updatedNotification.id ? updatedNotification : n)
          );
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [hotelId, sound, toast]);

  // Load notifications when hotelId changes
  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const markAsRead = useCallback(() => {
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
    playNotificationSound
  };
};
