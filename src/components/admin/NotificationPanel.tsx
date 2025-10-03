import { useState } from 'react';
import { Bell, Volume2, VolumeX, CheckCircle, XCircle, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { useNotifications } from '@/hooks/useNotifications';
import { formatDistanceToNow } from 'date-fns';
import { ptBR } from 'date-fns/locale';

interface NotificationPanelProps {
  className?: string;
}

export const NotificationPanel = ({ className }: NotificationPanelProps) => {
  const { notifications, unreadCount, loading, markAsRead, playNotificationSound, clearRealtime, availableSounds, selectedSound, setSelectedSound, soundEnabled, setSoundEnabled } = useNotifications();
  const [isOpen, setIsOpen] = useState(false);

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'sent':
        return <CheckCircle className="w-4 h-4 text-green-500" />;
      case 'failed':
        return <XCircle className="w-4 h-4 text-red-500" />;
      case 'queued':
      default:
        return <Clock className="w-4 h-4 text-yellow-500" />;
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'sent':
        return 'Enviado';
      case 'failed':
        return 'Falhou';
      case 'queued':
      default:
        return 'Pendente';
    }
  };

  const getTemplateText = (template: string) => {
    switch (template) {
      case 'reservation_confirmation':
        return 'Confirmação de Reserva';
      case 'reservation_admin_confirmation':
        return 'Confirmação de Reserva (Admin)';
      case 'reservation_customer_confirmation':
        return 'Confirmação de Reserva (Cliente)';
      case 'reservation_cancelled':
        return 'Cancelamento de Reserva';
      case 'payment_confirmation':
        return 'Confirmação de Pagamento';
      default:
        return template;
    }
  };

  const handleOpenNotifications = () => {
    setIsOpen(!isOpen);
    if (!isOpen && unreadCount > 0) {
      markAsRead();
    }
  };

  return (
    <div className={`relative ${className}`}>
      {/* Notification Bell Button */}
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={handleOpenNotifications}
          className="relative"
        >
          <Bell className="w-4 h-4" />
          {unreadCount > 0 && (
            <Badge
              variant="destructive"
              className="absolute -top-2 -right-2 h-5 w-5 rounded-full p-0 flex items-center justify-center text-xs"
            >
              {unreadCount > 99 ? '99+' : unreadCount}
            </Badge>
          )}
        </Button>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setSoundEnabled(!soundEnabled);
              if (!soundEnabled) {
                playNotificationSound();
              }
            }}
            title={soundEnabled ? 'Desativar som' : 'Ativar som'}
          >
            {soundEnabled ? (
              <Volume2 className="w-4 h-4" />
            ) : (
              <VolumeX className="w-4 h-4" />
            )}
          </Button>

          <select
            aria-label="Som de notificação"
            value={selectedSound}
            onChange={(e) => {
              const k = e.target.value;
              setSelectedSound(k);
              // test sound immediately when user selects
              try { (window as any).__testNotifSound && (window as any).__testNotifSound(k); } catch {}
            }}
            className="text-sm rounded-md border px-2 py-1 bg-transparent"
            title="Selecionar som"
          >
            {availableSounds.map(s => (
              <option key={s.key} value={s.key}>{s.label}</option>
            ))}
          </select>

          <Button size="sm" variant="ghost" onClick={() => playNotificationSound()}>Tocar</Button>
        </div>
      </div>

      {/* Notifications Panel */}
      {isOpen && (
        <Card className="absolute right-0 top-12 w-96 max-h-96 z-50 shadow-lg">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="text-lg flex items-center gap-2">
                <Bell className="w-5 h-5" />
                Notificações em tempo real
              </CardTitle>
                      <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground hidden sm:block">Últimas 24h</span>
                <Button size="sm" variant="outline" onClick={clearRealtime}>Limpar</Button>
                <Button size="sm" variant="ghost" onClick={() => window.dispatchEvent(new CustomEvent('openNotificationsAll', { detail: { showAll: true } }))}>Ver todas</Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <ScrollArea className="h-80">
              {loading ? (
                <div className="p-4 text-center text-muted-foreground">
                  Carregando notificações...
                </div>
              ) : notifications.length === 0 ? (
                <div className="p-4 text-center text-muted-foreground">
                  Nenhuma notificação encontrada
                </div>
              ) : (
                <div className="space-y-1">
                  {notifications.map((notification, index) => (
                    <div key={notification.id}>
                      <div className="p-3 hover:bg-muted/50 transition-colors">
                        <div className="flex items-start gap-3">
                          {getStatusIcon(notification.status)}
                          <div className="flex-1 space-y-1">
                            <div className="flex items-center justify-between">
                              <p className="text-sm font-medium">
                                {getTemplateText(notification.template)}
                              </p>
                              <Badge variant="outline" className="text-xs">
                                {getStatusText(notification.status)}
                              </Badge>
                            </div>
                            
                            {notification.to_email && (
                              <p className="text-xs text-muted-foreground">
                                Para: {notification.to_email}
                              </p>
                            )}
                            
                            <p className="text-xs text-muted-foreground">
                              {formatDistanceToNow(new Date(notification.created_at), {
                                addSuffix: true,
                                locale: ptBR
                              })}
                            </p>

                            {notification.reservation_id && (
                              <p className="text-xs text-muted-foreground">
                                Reserva: {notification.reservation_id.slice(0, 8)}...
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                      {index < notifications.length - 1 && <Separator />}
                    </div>
                  ))}
                </div>
              )}
            </ScrollArea>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
