import { useEffect, useMemo, useState, useRef } from 'react';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { emptyIndex, loadGalleryIndex, saveGalleryIndex, dedupeStrings, buildItemKey, type GalleryIndex } from '@/lib/galleryIndex';
import { defaultIntegrations } from '@/config/integrations';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Calendar as UiCalendar } from '@/components/ui/calendar';
import { supabase, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from '@/integrations/supabase/client';
import functionsApi from '@/lib/functionsApi';
import RoomsAdmin from '@/pages/RoomsAdmin';
import RoomTypesPanel from '@/components/admin/RoomTypesPanel';
import RoomsPanel from '@/components/admin/RoomsPanel';
import ProductsPanel from '@/components/admin/ProductsPanel';
import ReservationsPanel from '@/components/admin/ReservationsPanel';
import PaymentsPanel from '@/components/admin/PaymentsPanel';
import ReviewsPanel from '@/components/admin/ReviewsPanel';
import QrCodesPanel from '@/components/admin/QrCodesPanel';
import NotificationsManager from '@/components/admin/NotificationsManager';
import { Database } from '@/lib/supabase-types';
import { useToast } from '@/hooks/use-toast';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { isSandboxedIframe } from '@/lib/utils';
import { NotificationPanel } from '@/components/admin/NotificationPanel';
import { ReservationModal } from '@/components/modals/ReservationModal';
import { Plus } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

type GalleryItem = { name: string; url: string; provider: 'supabase' | 'imagekit' };

type ImageKitAuth = { signature: string; token: string; expire: number };

type IntegrationRow = {
  id?: string;
  provider: 'supabase' | 'mercadopago' | 'resend' | 'imagekit' | 'builder_cms';
  is_enabled: boolean;
  secret_ref: string;
  configJson: string; // stringified JSON for editing
};

const PROVIDERS: IntegrationRow['provider'][] = ['supabase', 'mercadopago', 'resend', 'imagekit', 'builder_cms'];
const HERO_PROVIDER = 'hero' as const;
const NOTIFICATIONS_PAGE_SIZE = 10;

const parseIntegrationConfig = (raw: any): Record<string, any> => {
  if (!raw) return {};
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw);
    } catch {
      return {};
    }
  }
  if (typeof raw === 'object' && raw !== null) {
    return raw as Record<string, any>;
  }
  return {};
};

const pickNonEmptyString = (values: unknown[]): string | null => {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) {
      return value.trim();
    }
    if (value !== null && value !== undefined) {
      const str = String(value).trim();
      if (str) return str;
    }
  }
  return null;
};

const Admin = () => {
  const [activeTab, setActiveTab] = useState<string>('overview');
  // Overview
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('user');
  const { toast } = useToast();

  // Reset password
  const [resetEmail, setResetEmail] = useState('');
  const [sendingReset, setSendingReset] = useState(false);

  // Hotel context
  const [hotelId, setHotelId] = useState<string>('');
  const [hotelName, setHotelName] = useState('');
  const [hotelSlug, setHotelSlug] = useState('');
  const [hotelDomain, setHotelDomain] = useState('');

  // Branding (hotel_settings)
  const [branding, setBranding] = useState({
    logo_url: '',
    favicon_url: '',
    primary_color: '',
    secondary_color: '',
    contact_email: '',
    contact_phone: '',
    address: '',
    city: '',
    state: '',
    country: '',
    is_public: true,
  });

  // Integrations (integration_settings)
  const [integrations, setIntegrations] = useState<IntegrationRow[]>([]);
  const [savingIntegrations, setSavingIntegrations] = useState(false);
  const [savingBranding, setSavingBranding] = useState(false);
  const [savingHotel, setSavingHotel] = useState(false);
  // RLS apply state
  const [rlsApplying, setRlsApplying] = useState(false);

  // Gallery
  const [files, setFiles] = useState<FileList | null>(null);
  const [gallery, setGallery] = useState<GalleryItem[]>([]);
  const galleryLoadingRef = useRef(false);
  const [uploading, setUploading] = useState(false);
  const [gIndex, setGIndex] = useState<GalleryIndex>(emptyIndex());
  const [savingIndex, setSavingIndex] = useState(false);
  const [newFilter, setNewFilter] = useState('');
  const [galleryError, setGalleryError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [onlyTagged, setOnlyTagged] = useState(false);
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [bulkTag, setBulkTag] = useState('');
  const [editOpen, setEditOpen] = useState(false);
  const [editKey, setEditKey] = useState<string | null>(null);
  const [editDesc, setEditDesc] = useState('');
  const [editShow, setEditShow] = useState(false);

  // Hero image settings (local)
  const [heroPreview, setHeroPreview] = useState<string>('');
  const [showHeroPicker, setShowHeroPicker] = useState(false);
  // Logo settings
  const [logoPreview, setLogoPreview] = useState<string>('');
  const [logoInput, setLogoInput] = useState<string>('');
  const [showLogoPicker, setShowLogoPicker] = useState(false);
  const [logoScalePercent, setLogoScalePercent] = useState<number>(100);

  useEffect(() => {
    const url = branding.logo_url || '';
    setLogoPreview(url);
    setLogoInput(url);
  }, [branding.logo_url]);

  useEffect(() => {
    setLogoInput(logoPreview || '');
  }, [logoPreview]);

  // Persist any pending logo once hotelId becomes available
  useEffect(() => {
    const persistPendingLogo = async () => {
      try {
        if (!hotelId) return;
        const pending = localStorage.getItem('pending_logo_url');
        if (!pending) return;
        await functionsApi.upsertHotelSettings({ hotel_id: hotelId, logo_url: pending });
        setBranding((prev) => ({ ...prev, logo_url: pending }));
        setLogoPreview(pending);
        setLogoInput(pending);
        localStorage.removeItem('pending_logo_url');
        toast({ title: 'Logo salva', description: 'Logo aplicada ao hotel.' });
      } catch (e: any) {
        toast({ title: 'Erro ao salvar logo pendente', description: e?.message || String(e), variant: 'destructive' });
      }
    };
    void persistPendingLogo();
  }, [hotelId]);

  // API Settings (dev only; use env vars em produção)
  const [supabaseUrl, setSupabaseUrl] = useState('');
  const [supabaseAnon, setSupabaseAnon] = useState('');
  const [resendKey, setResendKey] = useState('');
  const [mpPublic, setMpPublic] = useState('');
  const [mpAccess, setMpAccess] = useState('');
  const [imagekitPub, setImagekitPub] = useState('');
  const [imagekitPriv, setImagekitPriv] = useState('');
  const [imagekitUrlEndpoint, setImagekitUrlEndpoint] = useState('');
  const [imagekitAuthEndpoint, setImagekitAuthEndpoint] = useState('');
  const [imagekitDeleteEndpoint, setImagekitDeleteEndpoint] = useState('');

  // Reservation Modal
  const [showReservationModal, setShowReservationModal] = useState(false);

  // Realtime Notifications
  type Notif = {
    id: string;
    created_at: string;
    hotel_id: string;
    provider: string;
    template: string;
    to_email: string | null;
    status: 'queued' | 'sent' | 'failed';
    reservation_id: string | null;
    payload: any;
  };
  const [notifs, setNotifs] = useState<Notif[]>([]);
  const [loadingNotifs, setLoadingNotifs] = useState(false);
  const [notifPage, setNotifPage] = useState(1);

  // Dashboard reservations/calendar
  const [reservationsDash, setReservationsDash] = useState<any[]>([]);
  const [loadingReservationsDash, setLoadingReservationsDash] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date>(() => new Date());

  useEffect(() => {
    const load = async () => {
      if (!hotelId) return;
      setLoadingReservationsDash(true);
      try {
        const res = await functionsApi.getReservations(hotelId);
        const rows = Array.isArray((res as any)?.data) ? (res as any).data : Array.isArray(res) ? (res as any) : [];
        setReservationsDash(rows as any[]);
      } catch {
        setReservationsDash([]);
      } finally {
        setLoadingReservationsDash(false);
      }
    };
    load();
  }, [hotelId]);

  const selectedIso = useMemo(() => selectedDate.toISOString().slice(0, 10), [selectedDate]);
  const dayReservations = useMemo(() => {
    const d = new Date(selectedIso);
    const next = new Date(d); next.setDate(d.getDate() + 1);
    return reservationsDash.filter((r: any) => {
      const ci = new Date(String(r.check_in).slice(0, 10));
      const co = new Date(String(r.check_out).slice(0, 10));
      return ci < next && co > d; // hospedado no dia
    });
  }, [reservationsDash, selectedIso]);
  const dayCheckins = useMemo(() => reservationsDash.filter((r: any) => String(r.check_in).slice(0, 10) === selectedIso).length, [reservationsDash, selectedIso]);
  const dayCheckouts = useMemo(() => reservationsDash.filter((r: any) => String(r.check_out).slice(0, 10) === selectedIso).length, [reservationsDash, selectedIso]);

  const DAY_MS = 24 * 60 * 60 * 1000;
  const [clearedAt, setClearedAt] = useState<number>(() => {
    try { return Number(localStorage.getItem('rt_notifications_cleared_at') || '0'); } catch { return 0; }
  });
  const cleanupTimer = useRef<number | null>(null);

  useEffect(() => {
    if (cleanupTimer.current) window.clearInterval(cleanupTimer.current);
    cleanupTimer.current = window.setInterval(() => {
      const cutoff = Date.now() - DAY_MS;
      const floor = Math.max(clearedAt || 0, cutoff);
      setNotifs(prev => prev.filter(n => new Date(n.created_at).getTime() > floor));
    }, 60_000);
    return () => { if (cleanupTimer.current) window.clearInterval(cleanupTimer.current); };
  }, [clearedAt]);

  useEffect(() => {
    // Load current user and role
    let mounted = true;
    try {
      const sandbox = isSandboxedIframe();
      if (!sandbox) {
        supabase.auth.getUser()
          .then(({ data }) => {
            if (!mounted) return;
            const user = data.user;
            setEmail(user?.email || '');
            const isAdmin = !!user && (user.app_metadata as any)?.role === 'admin';
            setRole(isAdmin ? 'admin' : 'user');
            setResetEmail(user?.email || '');
          })
          .catch((err: any) => {
            if (!mounted) return;
            setEmail('');
            setRole('user');
            setResetEmail('');
            console.warn('Supabase getUser failed', err);
          });
      } else {
        // Running inside a sandboxed iframe (Builder preview). Avoid calling Supabase auth.
        setEmail('');
        setRole('user');
        setResetEmail('');
      }
    } catch (e) {
      // fallback to original behaviour if sandbox check fails
      supabase.auth.getUser()
        .then(({ data }) => {
          if (!mounted) return;
          const user = data.user;
          setEmail(user?.email || '');
          const isAdmin = !!user && (user.app_metadata as any)?.role === 'admin';
          setRole(isAdmin ? 'admin' : 'user');
          setResetEmail(user?.email || '');
        })
        .catch((err: any) => {
          if (!mounted) return;
          setEmail('');
          setRole('user');
          setResetEmail('');
          console.warn('Supabase getUser failed', err);
        });
    }

    // Load stored settings (dev convenience) and apply defaults
    try {
      const raw = localStorage.getItem('admin_settings');
      const s = raw ? JSON.parse(raw) : {};
      const fnBase = SUPABASE_URL.replace('.supabase.co', '.functions.supabase.co');
      const defaults = defaultIntegrations.imagekit;
      setSupabaseUrl(s.supabaseUrl || SUPABASE_URL);
      setSupabaseAnon(s.supabaseAnon || SUPABASE_PUBLISHABLE_KEY);
      setResendKey(s.resendKey || '');
      setMpPublic(s.mpPublic || '');
      setMpAccess(s.mpAccess || '');
      setImagekitPub(s.imagekitPub || defaults.publicKey || '');
      setImagekitPriv(s.imagekitPriv || '');
      setImagekitUrlEndpoint(s.imagekitUrlEndpoint || defaults.urlEndpoint || '');
      setImagekitAuthEndpoint(s.imagekitAuthEndpoint || defaults.authEndpoint || `${fnBase}/imagekit-auth`);
      setImagekitDeleteEndpoint(s.imagekitDeleteEndpoint || (s.imagekitAuthEndpoint || defaults.authEndpoint || `${fnBase}/imagekit-auth`).replace('imagekit-auth', 'imagekit-delete'));

      // Ensure defaults saved locally for next loads
      localStorage.setItem('admin_settings', JSON.stringify({
        supabaseUrl: s.supabaseUrl || SUPABASE_URL,
        supabaseAnon: s.supabaseAnon || SUPABASE_PUBLISHABLE_KEY,
        resendKey: s.resendKey || '',
        mpPublic: s.mpPublic || '',
        mpAccess: s.mpAccess || '',
        imagekitPub: s.imagekitPub || defaultIntegrations.imagekit.publicKey || '',
        imagekitPriv: s.imagekitPriv || '',
        imagekitUrlEndpoint: s.imagekitUrlEndpoint || defaultIntegrations.imagekit.urlEndpoint || '',
        imagekitAuthEndpoint: s.imagekitAuthEndpoint || defaultIntegrations.imagekit.authEndpoint || `${fnBase}/imagekit-auth`,
        imagekitDeleteEndpoint: s.imagekitDeleteEndpoint || ((s.imagekitAuthEndpoint || defaultIntegrations.imagekit.authEndpoint || `${fnBase}/imagekit-auth`).replace('imagekit-auth', 'imagekit-delete')),
        heroImageUrl: s.heroImageUrl || '',
        heroImageOriginalUrl: s.heroImageOriginalUrl || '',
      }));
      setHeroPreview(s.heroImageUrl || '');
    } catch {}

    // We defer initialization to avoid hoisting issues
    let initDone = false;

    return () => {
      mounted = false;
    };
  }, []);

  // Listen for requests to open the full notifications page/panel
  useEffect(() => {
    const handler = (e: any) => {
      setActiveTab('notifications');
      if (hotelId) loadNotifications(hotelId, true);
    };
    window.addEventListener('openNotificationsAll', handler);
    return () => window.removeEventListener('openNotificationsAll', handler);
  }, [hotelId]);

  const sessionStatus = useMemo(() => (email ? 'Ativa' : 'Indisponível'), [email]);

  const loadHotelContextFn = async () => {
    let hotel: any = null;

    // Prefer an explicit hotel stored in localStorage (current_hotel) when available.
    try {
      const cached = localStorage.getItem('current_hotel');
      if (cached) {
        try {
          const parsed = JSON.parse(cached);
          if (parsed && parsed.id) {
            // Try to validate cached hotel via edge function
            try {
              const res = await functionsApi.getHotels({ id: parsed.id });
              const rows = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
              if (rows.length > 0) {
                [hotel] = rows;
              }
            } catch (e) {
              // fallback to direct supabase lookup by id
              try {
                const { data: h } = await (supabase as any).from('hotels').select('*').eq('id', parsed.id).maybeSingle();
                if (h) hotel = h;
              } catch (_) {}
            }

            // If we found a valid cached hotel, persist it (keep format consistent)
            if (hotel) {
              try { localStorage.setItem('current_hotel', JSON.stringify(hotel)); } catch {}
            }
          }
        } catch (_) {
          // ignore parse errors
        }
      }
    } catch (_) {}

    // If no cached hotel or validation failed, fall back to selecting the first active hotel
    if (!hotel) {
      try {
        const res = await functionsApi.getHotels({ is_active: true });
        const rows = Array.isArray(res?.data) ? res.data : [];
        if (rows.length > 0) {
          [hotel] = rows;
        }
      } catch (fnError) {
        console.error('Admin: loadHotelContext getHotels failed', fnError);
      }

      if (!hotel) {
        const { data: hotelFallback, error: hErr } = await (supabase as any)
          .from('hotels')
          .select('*')
          .eq('is_active', true)
          .order('created_at', { ascending: true })
          .limit(1)
          .maybeSingle();
        if (hErr) {
          try {
            // Avoid passing circular/huge error objects to toast
            // @ts-ignore
            const { safeStringify, isSandboxedIframe } = await import('@/lib/utils');
            // @ts-ignore
            const desc = (hErr && hErr.message) ? hErr.message : safeStringify(hErr, 5000);

            // Detailed console logging for debugging (will not replace user-facing toast)
            try {
              if (console.groupCollapsed) console.groupCollapsed('Admin: loadHotelContext error');
              console.error('loadHotelContext error object:', hErr);
              console.log('stringified/error message:', desc);
              try {
                const sandbox = isSandboxedIframe();
                console.log('isSandboxedIframe:', sandbox);
              } catch (siErr) {
                console.log('isSandboxedIframe check failed', siErr);
              }
              if (console.groupEnd) console.groupEnd();
            } catch (logErr) {
              console.error('Error while logging loadHotelContext details:', logErr);
            }

            // Persist a detailed error snapshot in localStorage for later retrieval
            try {
              const snapshot = {
                ts: new Date().toISOString(),
                message: hErr?.message || null,
                code: hErr?.code || hErr?.status || null,
                stack: hErr?.stack || null,
                full: safeStringify(hErr, 20000),
                sandbox: (() => { try { return isSandboxedIframe(); } catch { return null; } })(),
              };
              try { localStorage.setItem('admin_last_loadHotel_error', snapshot.full ? snapshot.full : JSON.stringify(snapshot)); } catch (e) { console.warn('Could not save error snapshot', e); }
            } catch (saveErr) {
              console.warn('Failed to persist error snapshot', saveErr);
            }

            toast({ title: 'Erro ao carregar hotel', description: String(desc).slice(0, 1000), variant: 'destructive' });
          } catch (e) {
            console.error('Error while preparing error toast for loadHotelContext:', e, 'original:', hErr);
            try { localStorage.setItem('admin_last_loadHotel_error', String(hErr)); } catch {}
            toast({ title: 'Erro ao carregar hotel', description: String(hErr?.message || hErr || e), variant: 'destructive' });
          }
          return;
        }
        if (!hotelFallback) {
          toast({ title: 'Nenhum hotel ativo', description: 'Crie um registro em public.hotels.', variant: 'destructive' });
          return;
        }
        hotel = hotelFallback;
      }
    }

    setHotelId(hotel.id);
    setHotelName(hotel.name || '');
    setHotelSlug(hotel.slug || '');
    setHotelDomain(hotel.domain || '');

    let hotelSettings: any = null;
    try {
      const settingsRes = await functionsApi.getHotelSettings(hotel.id);
      hotelSettings = settingsRes?.data ?? null;
    } catch (fnError) {
      console.error('Admin: loadHotelContext getHotelSettings failed', fnError);
    }
    if (!hotelSettings) {
      const { data: hs } = await (supabase as any)
        .from('hotel_settings')
        .select('*')
        .eq('hotel_id', hotel.id)
        .maybeSingle();
      if (hs) {
        hotelSettings = hs;
      }
    }
    if (hotelSettings) {
      setBranding({
        logo_url: hotelSettings.logo_url || '',
        favicon_url: hotelSettings.favicon_url || '',
        primary_color: hotelSettings.primary_color || '',
        secondary_color: hotelSettings.secondary_color || '',
        contact_email: hotelSettings.contact_email || '',
        contact_phone: hotelSettings.contact_phone || '',
        address: hotelSettings.address || '',
        city: hotelSettings.city || '',
        state: hotelSettings.state || '',
        country: hotelSettings.country || '',
        is_public: hotelSettings.is_public ?? true,
      });
    }

    await loadIntegrations(hotel.id);

    // Load notifications and subscribe realtime
    await loadNotifications(hotel.id);
    subscribeNotifications(hotel.id);
  };

  useEffect(() => { void loadHotelContextFn(); }, []);

  const loadIntegrations = async (hid: string) => {
    if (!hid) return;

    const fetchViaFunctions = async () => {
      const res = await functionsApi.getIntegrationSettings({ hotel_id: hid });
      if (res && typeof res === 'object' && 'ok' in res) {
        if (res.ok && Array.isArray((res as any).data)) {
          return (res as any).data;
        }
        if (!res.ok) {
          throw new Error((res as any).error || 'Edge function request failed');
        }
      }
      if (Array.isArray((res as any)?.data)) return (res as any).data;
      if (Array.isArray(res)) return res as any[];
      return [] as any[];
    };

    const fetchViaSupabase = async () => {
      const { data, error } = await (supabase as any)
        .from('integration_settings')
        .select('*')
        .eq('hotel_id', hid);
      if (error) throw error;
      return data || [];
    };

    const ensureImageKitRow = async () => {
      const payload = {
        hotel_id: hid,
        provider: 'imagekit',
        is_enabled: true,
        secret_ref: 'IMAGEKIT_PRIVATE_KEY',
        config: {
          auth_endpoint: defaultIntegrations.imagekit.authEndpoint,
          url_endpoint: defaultIntegrations.imagekit.urlEndpoint,
          public_key: defaultIntegrations.imagekit.publicKey,
        },
      };

      try {
        const res = await functionsApi.upsertIntegrationSetting(payload);
        const row = res?.data ?? res;
        if (row && typeof row === 'object') return row;
      } catch (err) {
        console.error('Admin: imagekit upsert via function failed', err);
      }

      try {
        const { data, error } = await (supabase as any)
          .from('integration_settings')
          .upsert(payload, { onConflict: 'hotel_id,provider' })
          .select();
        if (error) throw error;
        const row = Array.isArray(data) ? data[0] : data;
        if (row) return row;
      } catch (fallbackErr) {
        console.error('Admin: imagekit upsert fallback failed', fallbackErr);
      }

      return null;
    };

    let rows: any[] = [];
    let usedFallback = false;

    try {
      rows = await fetchViaFunctions();
    } catch (err) {
      console.error('Admin: getIntegrationSettings via edge function failed', err);
      try {
        rows = await fetchViaSupabase();
        usedFallback = true;
      } catch (fallbackErr) {
        console.error('Admin: getIntegrationSettings fallback query failed', fallbackErr);
        toast({ title: 'Erro ao carregar integrações', description: fallbackErr?.message ?? String(fallbackErr), variant: 'destructive' });
        return;
      }
    }

    if (!Array.isArray(rows)) {
      rows = [];
    }

    const byProvider = new Map<string, any>();
    rows.forEach((row) => {
      if (row?.provider) byProvider.set(row.provider, row);
    });

    if (!byProvider.has('imagekit')) {
      const seeded = await ensureImageKitRow();
      if (seeded?.provider) {
        byProvider.set(seeded.provider, seeded);
      }
    }

    if (usedFallback) {
      toast({ title: 'Integraç��es via fallback', description: 'Usando conexão direta com Supabase.' });
    }

    const normalized: IntegrationRow[] = PROVIDERS.map((provider) => {
      const row = byProvider.get(provider);
      const config = parseIntegrationConfig(row?.config);
      return {
        id: row?.id,
        provider,
        is_enabled: !!row?.is_enabled,
        secret_ref: row?.secret_ref || '',
        configJson: JSON.stringify(config, null, 2),
      };
    });
    setIntegrations(normalized);

    const ik = byProvider.get('imagekit');
    if (ik) {
      try {
        const config = (() => {
          if (!ik?.config) return {};
          if (typeof ik.config === 'string') {
            try {
              return JSON.parse(ik.config);
            } catch {
              return {};
            }
          }
          return ik.config;
        })();
        const fnBase = SUPABASE_URL.replace('.supabase.co', '.functions.supabase.co');
        const authEndpoint = config.auth_endpoint || defaultIntegrations.imagekit.authEndpoint || `${fnBase}/imagekit-auth`;
        const deleteEndpoint = config.delete_endpoint || authEndpoint.replace('imagekit-auth', 'imagekit-delete');
        setImagekitPub(config.public_key || defaultIntegrations.imagekit.publicKey || '');
        setImagekitUrlEndpoint(config.url_endpoint || defaultIntegrations.imagekit.urlEndpoint || '');
        setImagekitAuthEndpoint(authEndpoint);
        setImagekitDeleteEndpoint(deleteEndpoint);
        try { setLogoScalePercent(Number(config.logoScalePercent) || 100); } catch {}
      } catch (err) {
        console.error('Admin: failed to sync ImageKit fields', err);
      }
    }
  };

  const handleSendReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendingReset(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(resetEmail, {
        redirectTo: `${window.location.origin}/login`,
      });
      if (error) throw error;
      toast({ title: 'E-mail enviado', description: 'Se existir conta, o e-mail de redefinição foi enviado.' });
    } catch (err: any) {
      toast({ title: 'Falha ao enviar', description: err.message, variant: 'destructive' });
    } finally {
      setSendingReset(false);
    }
  };

  const loadNotifications = async (hid: string, showAll = false) => {
    if (!hid) return;
    setLoadingNotifs(true);
    try {
      const res = await functionsApi.getNotifications({ hotel_id: hid });
      const rows = Array.isArray(res?.data) ? res.data : [];
      if (showAll) {
        setNotifs(rows as Notif[]);
      } else {
        const cutoff = Date.now() - DAY_MS;
        const floor = Math.max(clearedAt || 0, cutoff);
        const filtered = (rows || []).filter((n: any) => new Date(n.created_at).getTime() > floor);
        setNotifs(filtered as Notif[]);
      }
    } catch (error: any) {
      console.error('Admin: loadNotifications via edge function failed', error);
      try {
        const { data, error: supaError } = await (supabase as any)
          .from('notifications')
          .select('*')
          .eq('hotel_id', hid)
          .order('created_at', { ascending: false })
          .limit(50);
        if (supaError) throw supaError;
        if (showAll) {
          setNotifs((data || []) as Notif[]);
        } else {
          const cutoff = Date.now() - DAY_MS;
          const floor = Math.max(clearedAt || 0, cutoff);
          setNotifs(((data || []) as Notif[]).filter(n => new Date(n.created_at).getTime() > floor));
        }
        toast({ title: 'Dados carregados via fallback', description: 'Usando conexão direta com Supabase.' });
      } catch (fallbackError: any) {
        toast({ title: 'Erro ao carregar notificações', description: fallbackError?.message ?? String(fallbackError), variant: 'destructive' });
      }
    } finally {
      setLoadingNotifs(false);
    }
  };

  const subscribeNotifications = (hid: string) => {
    try {
      const channel = (supabase as any)
        .channel(`notifications-${hid}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications', filter: `hotel_id=eq.${hid}` }, (payload: any) => {
          const row = payload.new as Notif;
          setNotifs((prev) => {
            const cutoff = Date.now() - DAY_MS;
            const floor = Math.max(clearedAt || 0, cutoff);
            if (new Date(row.created_at).getTime() <= floor) return prev;
            const exists = prev.findIndex((n) => n.id === row.id);
            if (exists >= 0) {
              const next = [...prev];
              next[exists] = row;
              return next;
            }
            return [row, ...prev].slice(0, 50);
          });
          const status = row.status === 'sent' ? 'enviada' : row.status === 'failed' ? 'falhou' : 'na fila';
          toast({ title: `Notificação ${status}`, description: `${row.provider} ��� ${row.template}${row.to_email ? ` • ${row.to_email}` : ''}` });
        })
        .subscribe();
      (window as any).__notifChannel = channel;
    } catch {}
  };

// --- Notificações ---
useEffect(() => {
  setNotifPage(1);
}, [hotelId]);

useEffect(() => {
  const total = Math.max(1, Math.ceil(notifs.length / NOTIFICATIONS_PAGE_SIZE));
  if (notifPage > total) {
    setNotifPage(total);
  }
}, [notifPage, notifs.length]);

const clearRealtime = () => {
  const now = Date.now();
  try {
    localStorage.setItem('rt_notifications_cleared_at', String(now));
  } catch {}
  setClearedAt(now);
  setNotifs([]);
};

  const makeThumbnail = (url: string) => {
    if (!url) return url;
    try {
      if (url.includes('imagekit.io') && !/([?&])tr=/.test(url)) {
        const sep = url.includes('?') ? '&' : '?';
        return `${url}${sep}tr=w-600,h-400,fo-auto,q-80,f-webp`;
      }
      // for other providers just return original (browser will scale)
      return url;
    } catch {
      return url;
    }
  };

  const refreshGalleryFn = async () => {
    // Supabase list
    const { data, error } = await supabase.storage.from('gallery').list('', { limit: 200, sortBy: { column: 'name', order: 'desc' } });
    let supa: GalleryItem[] = [];
    if (!error) {
      supa = (data ?? [])
        .filter((f) => f.name && !f.name.endsWith('/'))
        .map((f) => ({ name: f.name, url: supabase.storage.from('gallery').getPublicUrl(f.name).data.publicUrl, provider: 'supabase' }));
    }

    // ImageKit list (server function)
    const listFromImageKit = async (): Promise<GalleryItem[] | null> => {
      // Avoid network fetches when running inside a sandboxed iframe (Builder preview), which blocks some requests
      const isSandboxedIframe = (() => {
        try {
          const fe = (window as any).frameElement as HTMLElement | null;
          if (!fe) return false;
          const s = fe.getAttribute('sandbox');
          return s !== null && !s.includes('allow-same-origin');
        } catch {
          return false;
        }
      })();
      if (isSandboxedIframe) return null;

      let listEndpoint = (import.meta as any)?.env?.VITE_IMAGEKIT_LIST_ENDPOINT as string | undefined;
      if (!listEndpoint) {
        try {
          const settings = JSON.parse(localStorage.getItem('admin_settings') || '{}');
          if (settings?.imagekitAuthEndpoint) {
            listEndpoint = settings.imagekitAuthEndpoint.replace('imagekit-auth', 'imagekit-list');
          }
        } catch {}
      }
      if (!listEndpoint) listEndpoint = defaultIntegrations.imagekit.listEndpoint || '/imagekit-list';
      try {
        const res = await fetch(`${listEndpoint}?folder=${encodeURIComponent('/gallery')}&limit=500`);
        if (!res.ok) {
          if (listEndpoint.includes('.functions.supabase.co/') && !listEndpoint.includes('/functions/v1/')) {
            const [left, right] = listEndpoint.split('.functions.supabase.co/');
            const alt = `${left}.functions.supabase.co/functions/v1/${right}`;
            const r2 = await fetch(`${alt}?folder=${encodeURIComponent('/gallery')}&limit=500`);
            if (r2.ok) {
              const j2 = await r2.json();
              const items = Array.isArray(j2?.items) ? j2.items : [];
              return items.map((i: any) => ({ name: i.name, url: i.url, provider: 'imagekit' as const }));
            }
          }
          return null;
        }
        const json = await res.json();
        const arr: any[] = Array.isArray(json?.items) ? json.items : [];
        return arr.map((i: any) => ({ name: i.name, url: i.url, provider: 'imagekit' as const }));
      } catch {
        return null;
      }
    };

    let ik: GalleryItem[] = [];
    const ikList = await listFromImageKit();
    if (ikList && ikList.length) {
      ik = ikList;
    } else {
      // fallback to recent local storage if no list endpoint
      try {
        const recent = JSON.parse(localStorage.getItem('imagekit_recent') || '[]');
        if (Array.isArray(recent)) {
          ik = recent.map((r: any) => ({ name: r.name, url: r.url, provider: 'imagekit' as const }));
        }
      } catch {}
    }

    // Merge and de-duplicate by url, attach thumbnails
    const mergedMap = new Map<string, GalleryItem & { thumbnail?: string }>();
    [...ik, ...supa].forEach((it) => {
      if (!mergedMap.has(it.url)) mergedMap.set(it.url, { ...it, thumbnail: makeThumbnail(it.url) });
    });
    setGallery(Array.from(mergedMap.values()));

    try {
      const idx = await loadGalleryIndex();
      setGIndex(idx);
    } catch {}
  };

  const uploadToImageKit = async (files: FileList) => {
    if (!imagekitUrlEndpoint || !imagekitPub || !imagekitAuthEndpoint) {
      throw new Error('Configure IMAGEKIT_URL_ENDPOINT, IMAGEKIT_PUBLIC_KEY e IMAGEKIT_AUTH_ENDPOINT');
    }
    const tryAuth = async (url: string) => {
      try {
        const r = await fetch(url);
        return r.ok ? r : null;
      } catch {
        return null;
      }
    };
    let authRes = await tryAuth(imagekitAuthEndpoint);
    if (!authRes && imagekitAuthEndpoint.includes('.functions.supabase.co/') && !imagekitAuthEndpoint.includes('/functions/v1/')) {
      const [left, right] = imagekitAuthEndpoint.split('.functions.supabase.co/');
      const alt = `${left}.functions.supabase.co/functions/v1/${right}`;
      const altRes = await tryAuth(alt);
      if (altRes) {
        authRes = altRes;
        setImagekitAuthEndpoint(alt);
      }
    }
    if (!authRes) throw new Error('Falha ao obter assinatura no auth endpoint');
    const { signature, token, expire } = (await authRes.json()) as ImageKitAuth;

    const uploaded: { name: string; url: string }[] = [];
    for (const file of Array.from(files)) {
      const fileName = `${Date.now()}-${file.name}`;
      const form = new FormData();
      form.append('file', file);
      form.append('fileName', fileName);
      form.append('publicKey', imagekitPub);
      form.append('signature', signature);
      form.append('expire', String(expire));
      form.append('token', token);
      form.append('folder', '/gallery');

      const res = await fetch('https://upload.imagekit.io/api/v1/files/upload', { method: 'POST', body: form });
      if (!res.ok) throw new Error(`Falha no upload ImageKit: ${res.status}`);
      const json = await res.json();
      uploaded.push({ name: json.name || fileName, url: json.url });
    }

    const recent = JSON.parse(localStorage.getItem('imagekit_recent') || '[]');
    const next = [...uploaded, ...recent].slice(0, 200);
    localStorage.setItem('imagekit_recent', JSON.stringify(next));
    setGallery((prev) => [...uploaded.map((u) => ({ ...u, provider: 'imagekit' as const })), ...prev]);
  };

  const uploadToSupabase = async (files: FileList) => {
    for (const file of Array.from(files)) {
      const path = `admin/${Date.now()}-${file.name}`;
      const { error } = await supabase.storage.from('gallery').upload(path, file, { upsert: true, cacheControl: '3600' });
      if (error) throw error;
    }
    await refreshGalleryFn();
  };

  const ensureGalleryLoaded = async () => {
    if (gallery.length > 0 || galleryLoadingRef.current) return;
    galleryLoadingRef.current = true;
    try {
      await refreshGalleryFn();
    } catch (err: any) {
      console.error('Admin: falha ao carregar galeria', err);
      toast({ title: 'Erro ao carregar galeria', description: err?.message ?? String(err), variant: 'destructive' });
    } finally {
      galleryLoadingRef.current = false;
    }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      if (imagekitUrlEndpoint && imagekitPub && imagekitAuthEndpoint) {
        await uploadToImageKit(files);
      } else {
        await uploadToSupabase(files);
      }
      toast({ title: 'Upload concluído', description: 'Imagens adicionadas.' });
      setFiles(null);
    } catch (err: any) {
      toast({ title: 'Falha no upload', description: err.message, variant: 'destructive' });
    } finally {
      setUploading(false);
    }
  };

  const toWebp = (url: string) => {
    if (!url) return url;
    if (url.includes('imagekit.io') && !/([?&])tr=/.test(url)) {
      const sep = url.includes('?') ? '&' : '?';
      return `${url}${sep}tr=f-webp,q-90`;
    }
    return url;
  };

  const applyHeroFromUrl = async (url: string) => {
    const transformed = toWebp(url);
    try {
      const raw = localStorage.getItem('admin_settings');
      const s = raw ? JSON.parse(raw) : {};
      s.heroImageOriginalUrl = url;
      s.heroImageUrl = transformed;
      localStorage.setItem('admin_settings', JSON.stringify(s));
    } catch {
      localStorage.setItem('admin_settings', JSON.stringify({ heroImageOriginalUrl: url, heroImageUrl: transformed }));
    }

    // Persist server-side so it survives reloads/devices
    try {
      if (hotelId) {
        // Load current config to preserve logoScalePercent and other fields
        let currentConfig: any = {
          public_key: imagekitPub || undefined,
          url_endpoint: imagekitUrlEndpoint || undefined,
          auth_endpoint: imagekitAuthEndpoint || undefined,
        };
        try {
          const res = await functionsApi.getIntegrationSettings({ hotel_id: hotelId, provider: 'imagekit' as any });
          const row = Array.isArray((res as any)?.data) ? (res as any).data[0] : (Array.isArray(res) ? res[0] : (res as any)?.data);
          if (row && row.config) {
            const parsedConfig = typeof row.config === 'string' ? JSON.parse(row.config) : row.config;
            currentConfig = { ...parsedConfig };
          }
        } catch (e) {
          console.warn('Could not load current integration config:', e);
        }

        const cfg = {
          ...currentConfig,
          heroImageUrl: transformed,
          heroImageOriginalUrl: url,
        } as any;
        await functionsApi.upsertIntegrationSetting({
          hotel_id: hotelId,
          provider: 'imagekit',
          is_enabled: true,
          secret_ref: 'IMAGEKIT_PRIVATE_KEY',
          config: cfg,
        } as any);
      }
    } catch (e: any) {
      console.warn('Persist hero to integration_settings failed', e?.message || e);
    }

    setHeroPreview(transformed);
    toast({ title: 'Hero atualizado', description: 'Imagem aplicada (WebP qualidade alta).' });
    setShowHeroPicker(false);
  };

  const handleHeroUploadInput = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fl = e.target.files;
    if (!fl || fl.length === 0) return;
    try {
      await uploadToImageKit(fl);
      const recent = JSON.parse(localStorage.getItem('imagekit_recent') || '[]');
      if (Array.isArray(recent) && recent[0]?.url) {
        applyHeroFromUrl(recent[0].url);
      }
    } catch (err: any) {
      toast({ title: 'Falha no upload', description: err.message, variant: 'destructive' });
    } finally {
      e.target.value = '';
    }
  };

  const handleToggleHeroPicker = () => {
    const willShow = !showHeroPicker;
    setShowHeroPicker(willShow);
    if (willShow) {
      setShowLogoPicker(false);
      void ensureGalleryLoaded();
    }
  };

  const applyLogoFromUrl = async (url: string) => {
    try {
      // Update UI immediately
      setBranding((prev) => ({ ...prev, logo_url: url }));
      setLogoPreview(url);
      setLogoInput(url);
      setShowLogoPicker(false);
      try { window.dispatchEvent(new CustomEvent('hotelLogoUpdated', { detail: url })); } catch {}

      // Persist now if hotelId is ready, otherwise queue to localStorage
      if (hotelId) {
        await functionsApi.upsertHotelSettings({ hotel_id: hotelId, logo_url: url });
        toast({ title: 'Logo atualizada', description: 'Logo aplicada.' });
      } else {
        try { localStorage.setItem('pending_logo_url', url); } catch {}
        toast({ title: 'Logo aplicada', description: 'Será salva assim que o hotel carregar.' });
      }
    } catch (err: any) {
      toast({ title: 'Erro ao atualizar logo', description: err.message, variant: 'destructive' });
    }
  };

  const handleLogoUploadInput = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fl = e.target.files;
    if (!fl || fl.length === 0) return;
    try {
      await uploadToImageKit(fl);
      const recent = JSON.parse(localStorage.getItem('imagekit_recent') || '[]');
      if (Array.isArray(recent) && recent[0]?.url) {
        applyLogoFromUrl(recent[0].url);
      }
    } catch (err: any) {
      toast({ title: 'Falha no upload', description: err.message, variant: 'destructive' });
    } finally {
      e.target.value = '';
    }
  };

  const handleToggleLogoPicker = () => {
    const willShow = !showLogoPicker;
    setShowLogoPicker(willShow);
    if (willShow) {
      setShowHeroPicker(false);
      void ensureGalleryLoaded();
    }
  };

  const handleApplyLogoInput = async () => {
    const trimmed = logoInput.trim();
    if (!trimmed) {
      toast({ title: 'Informe a URL da logo', description: 'Cole ou envie uma imagem antes de aplicar.', variant: 'destructive' });
      return;
    }
    await applyLogoFromUrl(trimmed);
  };

  const deleteImage = async (item: GalleryItem) => {
    try {
      if (item.provider === 'imagekit') {
        // Resolve delete endpoint from settings/auth endpoint
        const candidates: string[] = [];
        try {
          const settings = JSON.parse(localStorage.getItem('admin_settings') || '{}');
          const explicitDel = settings?.imagekitDeleteEndpoint || '';
          if (explicitDel) candidates.push(explicitDel);
          let base = imagekitAuthEndpoint || settings?.imagekitAuthEndpoint || '';
          if (base) {
            candidates.push(base.replace('imagekit-auth', 'imagekit-delete'));
            if (base.includes('.functions.supabase.co/') && !base.includes('/functions/v1/')) {
              const [left, right] = base.split('.functions.supabase.co/');
              candidates.push(`${left}.functions.supabase.co/functions/v1/${right}`.replace('imagekit-auth', 'imagekit-delete'));
            }
          }
          const listBase = (settings?.imagekitListEndpoint || defaultIntegrations.imagekit.listEndpoint || '').toString();
          if (listBase.includes('.functions.supabase.co/')) {
            candidates.push(listBase.replace('imagekit-list', 'imagekit-delete'));
          }
        } catch {}
        try {
          const def = defaultIntegrations.imagekit.authEndpoint || '';
          if (def) candidates.push(def.replace('imagekit-auth', 'imagekit-delete'));
        } catch {}
        try {
          const fnBase = SUPABASE_URL.replace('.supabase.co', '.functions.supabase.co');
          candidates.push(`${fnBase}/functions/v1/imagekit-delete`);
        } catch {}
        // 1) Resolver fileId via endpoint de listagem do ImageKit
        let fileId: string | null = null;
        try {
          // Avoid network fetches when running inside a sandboxed iframe (Builder preview)
          const isSandboxedIframeLocal = (() => {
            try {
              const fe = (window as any).frameElement as HTMLElement | null;
              if (!fe) return false;
              const s = fe.getAttribute('sandbox');
              return s !== null && !s.includes('allow-same-origin');
            } catch {
              return false;
            }
          })();
          if (!isSandboxedIframeLocal) {
            let listEndpoint = (import.meta as any)?.env?.VITE_IMAGEKIT_LIST_ENDPOINT as string | undefined;
            if (!listEndpoint) {
              try {
                const settings = JSON.parse(localStorage.getItem('admin_settings') || '{}');
                if (settings?.imagekitAuthEndpoint) listEndpoint = settings.imagekitAuthEndpoint.replace('imagekit-auth', 'imagekit-list');
                if (settings?.imagekitListEndpoint) listEndpoint = settings.imagekitListEndpoint;
              } catch {}
            }
            if (!listEndpoint) listEndpoint = defaultIntegrations.imagekit.listEndpoint || '';
            if (listEndpoint) {
              let res = await fetch(`${listEndpoint}?folder=${encodeURIComponent('/gallery')}&limit=500`);
              if (!res.ok && listEndpoint.includes('.functions.supabase.co/') && !listEndpoint.includes('/functions/v1/')) {
                const [left, right] = listEndpoint.split('.functions.supabase.co/');
                const alt = `${left}.functions.supabase.co/functions/v1/${right}`;
                res = await fetch(`${alt}?folder=${encodeURIComponent('/gallery')}&limit=500`);
              }
              if (res.ok) {
                const json = await res.json().catch(() => ({} as any));
                const arr: any[] = Array.isArray(json?.items) ? json.items : [];
                const match = arr.find((i: any) => i.url === item.url || i.name === item.name);
                fileId = match?.fileId || null;
              }
            }
          }
        } catch {}
        if (!fileId) throw new Error('fileId não encontrado via listagem.');
        // 2) Obter JWT do Supabase (verify_jwt=true no backend)
        const { data: sess } = await supabase.auth.getSession();
        const token = sess?.session?.access_token;
        if (!token) throw new Error('Sessão inválida. Faça login como admin.');
        // 3) Tentar endpoints de delete com Authorization e fileId
        const tried: string[] = [];
        let ok = false;
        for (const endpoint of candidates.filter(Boolean)) {
          tried.push(endpoint);
          try {
            const res = await fetch(endpoint, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
              body: JSON.stringify({ fileId }),
            });
            if (res.ok) { ok = true; break; }
          } catch {}
        }
        if (!ok) throw new Error(`Falha ao excluir no ImageKit (tentados: ${tried.join(', ')})`);
        toast({ title: 'Excluída (ImageKit)', description: item.name });
        // Remove do índice, se existir
        try {
          const key = buildItemKey('imagekit', item.name, item.url);
          const next = { ...gIndex } as GalleryIndex;
          if (next.items[key]) {
            delete next.items[key];
            await saveGalleryIndex(next);
            setGIndex(next);
          }
        } catch {}
        setGallery((prev) => prev.filter((g) => !(g.provider === 'imagekit' && g.url === item.url)));
        return;
      }
      const { error } = await supabase.storage.from('gallery').remove([item.name]);
      if (error) {
        toast({ title: 'Erro ao excluir', description: error.message, variant: 'destructive' });
        return;
      }
      toast({ title: 'Excluída', description: item.name });
      try {
        const key = buildItemKey('supabase', item.name, item.url);
        const next = { ...gIndex } as GalleryIndex;
        if (next.items[key]) {
          delete next.items[key];
          await saveGalleryIndex(next);
          setGIndex(next);
        }
      } catch {}
      refreshGalleryFn();
    } catch (err: any) {
      toast({ title: 'Erro ao excluir', description: err.message, variant: 'destructive' });
    }
  };

  const saveSettings = async () => {
    const data = { supabaseUrl, supabaseAnon, resendKey, mpPublic, mpAccess, imagekitPub, imagekitPriv, imagekitUrlEndpoint, imagekitAuthEndpoint, imagekitDeleteEndpoint };
    // Merge with existing admin_settings to avoid wiping heroImage fields
    try {
      const raw = localStorage.getItem('admin_settings');
      const existing = raw ? JSON.parse(raw) : {};
      const merged = { ...existing, ...data };
      localStorage.setItem('admin_settings', JSON.stringify(merged));
    } catch {
      localStorage.setItem('admin_settings', JSON.stringify(data));
    }

    // Persistir no Supabase em integration_settings (apenas configs públicas)
    if (hotelId) {
      try {
        const payload: any = {
          hotel_id: hotelId,
          provider: 'imagekit',
          is_enabled: !!(imagekitPub && imagekitUrlEndpoint && imagekitAuthEndpoint),
          secret_ref: imagekitPriv ? 'IMAGEKIT_PRIVATE_KEY' : null,
          config: {
            public_key: imagekitPub || null,
            url_endpoint: imagekitUrlEndpoint || null,
            auth_endpoint: imagekitAuthEndpoint || null,
            delete_endpoint: imagekitDeleteEndpoint || null,
          },
        };

        let usedFallback = false;
        try {
          await functionsApi.upsertIntegrationSetting(payload);
        } catch (fnErr) {
          console.error('Admin: upsertIntegrationSetting via edge function failed', fnErr);
          throw new Error('Unable to persist integration settings: edge function unavailable. Writes to integration_settings are restricted by RLS and cannot be performed from the browser. Please ensure the edge function is reachable or perform this action from a trusted server.');
        }

        toast({ title: 'Config salva', description: usedFallback ? 'ImageKit atualizado via fallback direto no Supabase.' : 'ImageKit atualizado no Supabase.' });
        await loadIntegrations(hotelId);
      } catch (err: any) {
        toast({ title: 'Falha ao salvar integrações', description: err.message, variant: 'destructive' });
      }
    } else {
      toast({ title: 'Configurações salvas', description: 'Dev apenas. Em produção, use variáveis de ambiente.' });
    }
  };

  const addFilter = () => {
    const f = newFilter.trim();
    if (!f) return;
    setGIndex((prev) => ({ ...prev, filters: dedupeStrings([...(prev.filters || []), f]) }));
    setNewFilter('');
  };

  const removeFilter = (f: string) => {
    setGIndex((prev) => {
      const next: GalleryIndex = { ...prev, filters: (prev.filters || []).filter((x) => x !== f), items: { ...prev.items } } as GalleryIndex;
      for (const [k, v] of Object.entries(next.items)) {
        if (v.filters?.includes(f)) {
          next.items[k] = { ...v, filters: (v.filters || []).filter((x) => x !== f) };
        }
      }
      return next;
    });
  };

  const toggleTag = (item: GalleryItem, tag: string) => {
    setGIndex((prev) => {
      const key = buildItemKey(item.provider, item.name, item.url);
      const current = prev.items[key] || { url: item.url, thumbnail: null, filters: [] };
      const has = current.filters.includes(tag);
      const updated = { ...current, filters: has ? current.filters.filter((t) => t !== tag) : dedupeStrings([...current.filters, tag]) };
      return { ...prev, items: { ...prev.items, [key]: updated } } as GalleryIndex;
    });
  };

  const saveIndex = async () => {
    try {
      setSavingIndex(true);
      await saveGalleryIndex(gIndex);
      toast({ title: 'Filtros salvos', description: 'Index da galeria atualizado.' });
    } catch (err: any) {
      toast({ title: 'Erro ao salvar filtros', description: err.message, variant: 'destructive' });
    } finally {
      setSavingIndex(false);
    }
  };

  const toggleSelect = (key: string) => {
    setSelectedKeys((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };

  const bulkApplyTag = (tag: string) => {
    const t = tag.trim();
    if (!t || selectedKeys.length === 0) return;
    setGIndex((prev) => {
      const next: GalleryIndex = { ...prev, items: { ...prev.items } } as GalleryIndex;
      for (const key of selectedKeys) {
        const current = next.items[key] || { url: findUrlByKey(key), thumbnail: null, filters: [] };
        const filters = dedupeStrings([...(current.filters || []), t]);
        next.items[key] = { ...current, filters };
      }
      return next;
    });
  };

  const bulkRemoveTag = (tag: string) => {
    const t = tag.trim();
    if (!t || selectedKeys.length === 0) return;
    setGIndex((prev) => {
      const next: GalleryIndex = { ...prev, items: { ...prev.items } } as GalleryIndex;
      for (const key of selectedKeys) {
        const current = next.items[key];
        if (!current) continue;
        next.items[key] = { ...current, filters: (current.filters || []).filter((x) => x !== t) };
      }
      return next;
    });
  };

  const findUrlByKey = (key: string): string => {
    // Try resolve from current gallery list
    for (const g of gallery) {
      const k = buildItemKey(g.provider, g.name, g.url);
      if (k === key) return g.url;
    }
    // Fallback from index itself
    return gIndex.items[key]?.url || '';
  };

  const clearSettings = () => {
    localStorage.removeItem('admin_settings');
    setSupabaseUrl('');
    setSupabaseAnon('');
    setResendKey('');
    setMpPublic('');
    setMpAccess('');
    setImagekitPub('');
    setImagekitPriv('');
    setImagekitUrlEndpoint('');
    setImagekitAuthEndpoint('');
  };

  const saveHotelBasic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hotelId) return;
    setSavingHotel(true);
    try {
      const { error } = await (supabase as any)
        .from('hotels')
        .update({ name: hotelName, slug: hotelSlug, domain: hotelDomain })
        .eq('id', hotelId);
      if (error) throw error;
      toast({ title: 'Hotel atualizado', description: 'Dados básicos salvos.' });
    } catch (err: any) {
      toast({ title: 'Erro ao salvar hotel', description: err.message, variant: 'destructive' });
    } finally {
      setSavingHotel(false);
    }
  };

  const saveBranding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hotelId) return;
    setSavingBranding(true);
    try {
      const payload = { ...branding, hotel_id: hotelId } as any;
      await functionsApi.upsertHotelSettings(payload);
      toast({ title: 'Branding salvo', description: 'Configurações de branding atualizadas.' });
    } catch (err: any) {
      toast({ title: 'Erro ao salvar branding', description: err.message, variant: 'destructive' });
    } finally {
      setSavingBranding(false);
    }
  };

  const saveAllIntegrations = async () => {
    if (!hotelId) return;
    setSavingIntegrations(true);
    try {
      const fallbackProviders = new Set<string>();
      for (const row of integrations) {
        let config: any = {};
        try {
          config = row.configJson ? JSON.parse(row.configJson) : {};
        } catch (e: any) {
          throw new Error(`Config inválida em ${row.provider}: ${e.message}`);
        }
        const payload: any = {
          hotel_id: hotelId,
          provider: row.provider,
          is_enabled: row.is_enabled,
          secret_ref: row.secret_ref || null,
          config,
        };

        try {
          await functionsApi.upsertIntegrationSetting(payload);
        } catch (fnErr) {
          console.error(`Admin: upsertIntegrationSetting via edge function failed (${row.provider})`, fnErr);
          throw new Error(`Unable to persist integration setting for provider ${row.provider}: edge function unavailable. Writes are restricted by RLS and cannot be performed from the browser.`);
        }
      }

      const fallbackNote = fallbackProviders.size
        ? `Configurações atualizadas (fallback: ${Array.from(fallbackProviders).join(', ')}).`
        : 'Configurações atualizadas.';
      toast({ title: 'Integrações salvas', description: fallbackNote });
      await loadIntegrations(hotelId);
    } catch (err: any) {
      toast({ title: 'Erro ao salvar integrações', description: err.message, variant: 'destructive' });
    } finally {
      setSavingIntegrations(false);
    }
  };

  // One-click: call Edge Function to apply RLS on home_room_cards
  const handleEnableRls = async () => {
    setRlsApplying(true);
    try {
      const { data: sess } = await supabase.auth.getSession();
      const token = (sess as any)?.session?.access_token;
      if (!token) throw new Error('Sessão inválida. Faça login como admin.');

      const fnBase = SUPABASE_URL.replace('.supabase.co', '.functions.supabase.co');
      const functionUrl = `${fnBase}/functions/v1/enable-room-rls`;

      const res = await fetch(functionUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      });

      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error || json?.message || `HTTP ${res.status}`);

      toast({ title: 'RLS aplicada', description: 'Políticas aplicadas com sucesso.' });
    } catch (err: any) {
      toast({ title: 'Erro ao aplicar RLS', description: err?.message || String(err), variant: 'destructive' });
    } finally {
      setRlsApplying(false);
    }
  };

  const syncTexts = async () => {
    try {
      if (!hotelId) {
        toast({ title: 'Hotel não definido', description: 'Selecione um hotel primeiro', variant: 'destructive' });
        return;
      }
      if (typeof document === 'undefined') {
        toast({ title: 'Erro', description: 'Ambiente inválido para coletar textos.', variant: 'destructive' });
        return;
      }
      const nodes = Array.from(document.querySelectorAll('[data-text-type]')) as HTMLElement[];
      const items = nodes
        .map((el, idx) => {
          const type = el.getAttribute('data-text-type') || 'unknown';
          const content = (el.textContent || '').trim();
          if (!content) return null;
          const comp = el.getAttribute('data-component-path') || `${window.location.pathname}:${el.tagName.toLowerCase()}`;
          const key = `${type}::${comp}::${idx}`;
          return { hotel_id: hotelId, key, type, component_path: comp, locale: 'pt', content };
        })
        .filter((x) => !!x) as any[];
      if (!items.length) {
        toast({ title: 'Nenhum texto encontrado', description: 'Nenhum elemento com data-text-type foi encontrado.' });
        return;
      }
      await functionsApi.upsertTextStrings(items);
      toast({ title: 'Textos sincronizados', description: `${items.length} strings upserted.` });
    } catch (err: any) {
      toast({ title: 'Erro ao sincronizar', description: err?.message || String(err), variant: 'destructive' });
    }
  };

  const visibleGallery = (() => {
    const q = search.trim().toLowerCase();
    const rows = gallery.map((g) => {
      const key = buildItemKey(g.provider, g.name, g.url);
      const meta = gIndex.items[key] || { url: g.url, thumbnail: null, filters: [] };
      return { item: g, meta, key };
    });
    return rows.filter((r) => {
      const match = q ? (r.item.name.toLowerCase().includes(q) || r.item.url.toLowerCase().includes(q)) : true;
      const tagOk = onlyTagged ? (r.meta.filters && r.meta.filters.length > 0) : true;
      return match && tagOk;
    });
  })();

  const totalNotifPages = Math.max(1, Math.ceil(notifs.length / NOTIFICATIONS_PAGE_SIZE));
  const currentNotifPage = Math.min(notifPage, totalNotifPages);
  const notifStartIndex = (currentNotifPage - 1) * NOTIFICATIONS_PAGE_SIZE;
  const paginatedNotifs = notifs.slice(notifStartIndex, notifStartIndex + NOTIFICATIONS_PAGE_SIZE);
  const notifRangeFrom = notifs.length === 0 ? 0 : notifStartIndex + 1;
  const notifRangeTo = notifs.length === 0 ? 0 : Math.min(notifStartIndex + NOTIFICATIONS_PAGE_SIZE, notifs.length);

  const tabTriggerClass = 'min-w-[6rem] text-xs sm:text-sm';

  const enableSafeMode = () => {
    try {
      // remove problematic localStorage keys
      try { localStorage.removeItem('admin_settings'); } catch {}
      try { localStorage.removeItem('imagekit_recent'); } catch {}
      try {
        Object.keys(localStorage).forEach((k) => {
          try { if (k && k.startsWith('palette_tokens::')) localStorage.removeItem(k); } catch {}
        });
      } catch {}
      // add body class to force fallback colors
      try { document.body.classList.add('safe-mode'); } catch {}
      // small delay to ensure class applied before reload
      setTimeout(() => { try { window.location.reload(); } catch {} }, 200);
    } catch (e) {}
  };

  return (
    <div className="min-h-screen p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <h1 className="text-3xl font-bold">Painel Administrativo</h1>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => { window.open('/', '_blank'); }}>
              Ver site
            </Button>
          </div>
        </div>

        <div className="rounded-lg border bg-primary/10 p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between">
          <span className="text-sm">Acesse a página de vendas para ver como os clientes conhecem o sistema.</span>
          <Button className="mt-2 sm:mt-0 bg-primary hover:bg-primary-hover text-primary-foreground" size="sm" onClick={() => { window.location.href = '/landingpage'; }}>
            Ir para Landing Page
          </Button>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <div className="overflow-x-auto pb-2">
            <TabsList className="flex w-full min-w-max justify-start gap-1 rounded-lg bg-muted/70 p-1 sm:p-2">
              <TabsTrigger value="overview" className={tabTriggerClass}>Visão Geral</TabsTrigger>
              <TabsTrigger value="hotel" className={tabTriggerClass}>Hotel</TabsTrigger>
              <TabsTrigger value="gallery" className={tabTriggerClass}>Galeria</TabsTrigger>
              <TabsTrigger value="rooms" className={tabTriggerClass}>Quartos (Cards)</TabsTrigger>
              <TabsTrigger value="rooms-list" className={tabTriggerClass}>Quartos (Lista)</TabsTrigger>
              <TabsTrigger value="room-types" className={tabTriggerClass}>Tipos de Quarto</TabsTrigger>
              <TabsTrigger value="products" className={tabTriggerClass}>Produtos</TabsTrigger>
              <TabsTrigger value="reservations" className={tabTriggerClass}>Reservas</TabsTrigger>
              <TabsTrigger value="payments" className={tabTriggerClass}>Caixa</TabsTrigger>
              <TabsTrigger value="integrations" disabled className={`${tabTriggerClass} hidden`}>Integrações</TabsTrigger>
              <TabsTrigger value="reviews" className={tabTriggerClass}>Avaliações</TabsTrigger>
              <TabsTrigger value="notifications" className={tabTriggerClass}>Notificações</TabsTrigger>
              <TabsTrigger value="qr" className={tabTriggerClass}>QR Code</TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="overview" className="mt-6">
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between mb-6">
              <h2 className="text-2xl font-bold">Painel Administrativo</h2>
              <div className="flex flex-wrap items-center gap-3">
                <NotificationPanel />
                <Button
                  onClick={() => setShowReservationModal(true)}
                  className="bg-primary hover:bg-primary-hover"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Nova Reserva
                </Button>
              </div>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
              <Card>
                <CardHeader>
                  <CardTitle>Calendário e Reservas</CardTitle>
                </CardHeader>
                <CardContent>
                  <UiCalendar
                    mode="single"
                    selected={selectedDate}
                    onSelect={(d) => d && setSelectedDate(d)}
                    className="rounded-md border"
                  />
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <Badge variant="outline">Entradas: {dayCheckins}</Badge>
                    <Badge variant="outline">Saídas: {dayCheckouts}</Badge>
                    <Badge variant="secondary">Hospedados: {dayReservations.length}</Badge>
                  </div>
                  <div className="mt-4 space-y-2">
                    {loadingReservationsDash && <div className="text-sm text-muted-foreground">Carregando…</div>}
                    {!loadingReservationsDash && dayReservations.slice(0, 6).map((r: any) => (
                      <div key={r.id} className="flex flex-col gap-2 rounded-md border p-2 sm:flex-row sm:items-center sm:justify-between">
                        <div className="text-sm">
                          <div className="font-medium">{r.customer_name || r.customers?.full_name || r.customer?.name || 'Cliente'}</div>
                          <div className="text-xs text-muted-foreground">{String(r.check_in).slice(0,10)} → {String(r.check_out).slice(0,10)}</div>
                        </div>
                        <Badge variant="outline" className="capitalize self-start sm:self-auto">{String(r.status || 'pending')}</Badge>
                      </div>
                    ))}
                    {!loadingReservationsDash && dayReservations.length === 0 && (
                      <div className="text-sm text-muted-foreground">Sem reservas neste dia.</div>
                    )}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Notificações (últimas 24h)</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between mb-3">
                    <span className="text-sm text-muted-foreground">Total</span>
                    <Badge variant="secondary" className="w-fit sm:w-auto">{notifs.length}</Badge>
                  </div>
                  <div className="space-y-2">
                    {notifs.slice(0, 8).map((n) => (
                      <div key={n.id} className="flex flex-col gap-2 rounded-md border p-2 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`h-2 w-2 rounded-full ${n.status === 'sent' ? 'bg-green-500' : n.status === 'failed' ? 'bg-red-500' : 'bg-yellow-500'}`} />
                          <div className="text-sm">
                            <div className="font-medium">{n.provider} • {n.template}</div>
                            {n.to_email ? <div className="text-xs text-muted-foreground truncate max-w-[220px] sm:max-w-[180px]">{n.to_email}</div> : null}
                          </div>
                        </div>
                        <div className="text-xs text-muted-foreground whitespace-normal sm:ml-2 sm:text-right sm:whitespace-nowrap">{formatDistanceToNow(new Date(n.created_at), { addSuffix: true })}</div>
                      </div>
                    ))}
                    {notifs.length === 0 && <div className="text-sm text-muted-foreground">Sem notificações recentes.</div>}
                  </div>
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center mt-3">
                    <Button variant="outline" size="sm" onClick={() => setActiveTab('notifications')} className="w-full sm:w-auto">Ver todas</Button>
                    <Button variant="ghost" size="sm" onClick={clearRealtime} className="w-full sm:w-auto">Limpar recentes</Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="hotel" className="mt-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle>Dados básicos do hotel</CardTitle>
                </CardHeader>
                <CardContent>
                  <form onSubmit={saveHotelBasic} className="space-y-4">
                    <div>
                      <Label>Nome</Label>
                      <Input value={hotelName} onChange={(e) => setHotelName(e.target.value)} placeholder="Hotel Modelo" />
                    </div>
                    <div>
                      <Label>Slug</Label>
                      <Input value={hotelSlug} onChange={(e) => setHotelSlug(e.target.value.toLowerCase())} placeholder="hotel-modelo" />
                    </div>
                    <div>
                      <Label>Domínio</Label>
                      <Input value={hotelDomain} onChange={(e) => setHotelDomain(e.target.value)} placeholder="hotelmodelo.com" />
                    </div>
                    <Button type="submit" disabled={!hotelId || savingHotel}>{savingHotel ? 'Salvando...' : 'Salvar'}</Button>
                  </form>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Branding</CardTitle>
                </CardHeader>
                <CardContent>
                  <form onSubmit={saveBranding} className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <Label>Logo URL</Label>
                        <Input value={branding.logo_url} onChange={(e) => setBranding({ ...branding, logo_url: e.target.value })} />
                      </div>
                      <div>
                        <Label>Favicon URL</Label>
                        <Input value={branding.favicon_url} onChange={(e) => setBranding({ ...branding, favicon_url: e.target.value })} />
                      </div>
                      <div>
                        <Label>Cor primária</Label>
                        <Input value={branding.primary_color} onChange={(e) => setBranding({ ...branding, primary_color: e.target.value })} placeholder="#0F172A" />
                      </div>
                      <div>
                        <Label>Cor secundária</Label>
                        <Input value={branding.secondary_color} onChange={(e) => setBranding({ ...branding, secondary_color: e.target.value })} placeholder="#334155" />
                      </div>
                      <div>
                        <Label>E-mail</Label>
                        <Input value={branding.contact_email} onChange={(e) => setBranding({ ...branding, contact_email: e.target.value })} />
                      </div>
                      <div>
                        <Label>Telefone</Label>
                        <Input value={branding.contact_phone} onChange={(e) => setBranding({ ...branding, contact_phone: e.target.value })} />
                      </div>
                      <div className="md:col-span-2">
                        <Label>Endereço</Label>
                        <Input value={branding.address} onChange={(e) => setBranding({ ...branding, address: e.target.value })} />
                      </div>
                      <div>
                        <Label>Cidade</Label>
                        <Input value={branding.city} onChange={(e) => setBranding({ ...branding, city: e.target.value })} />
                      </div>
                      <div>
                        <Label>Estado</Label>
                        <Input value={branding.state} onChange={(e) => setBranding({ ...branding, state: e.target.value })} />
                      </div>
                      <div>
                        <Label>País</Label>
                        <Input value={branding.country} onChange={(e) => setBranding({ ...branding, country: e.target.value })} />
                      </div>
                      <div className="flex items-center gap-2">
                        <Switch checked={branding.is_public} onCheckedChange={(v) => setBranding({ ...branding, is_public: !!v })} />
                        <Label>Configurações públicas</Label>
                      </div>
                    </div>
                    <Button type="submit" disabled={!hotelId || savingBranding}>{savingBranding ? 'Salvando...' : 'Salvar branding'}</Button>
                  </form>
                </CardContent>
              </Card>
            </div>

            {/* ColorPalettesPanel desabilitado - não funciona ainda
            <div className="mt-6">
              <ColorPalettesPanel hotelId={hotelId} />
            </div>
            */}

            <div className="mt-6">
              <Card>
                <CardHeader>
                  <CardTitle>Imagem do Hero</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex flex-col md:flex-row items-start gap-4">
                    <div className="w-full md:w-64 h-36 bg-muted rounded overflow-hidden">
                      {heroPreview ? (
                        <img src={heroPreview} alt="Hero atual" className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-sm text-muted-foreground">Sem imagem</div>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Button variant="outline" onClick={handleToggleHeroPicker}>
                        {showHeroPicker ? 'Fechar seleç��o' : 'Escolher da galeria'}
                      </Button>
                      <div>
                        <Input type="file" accept="image/*" onChange={handleHeroUploadInput} />
                      </div>
                    </div>
                  </div>
                  {showHeroPicker && (
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                      {gallery.map((g) => (
                        <button key={g.url} type="button" onClick={() => applyHeroFromUrl(g.url)} className="relative group border rounded overflow-hidden">
                          <img src={(g as any).thumbnail || g.url} alt={g.name} className="w-full h-28 sm:h-32 md:h-40 object-cover group-hover:scale-105 transition-transform" loading="lazy" onError={(e:any) => { if (e?.currentTarget && e.currentTarget.src !== g.url) e.currentTarget.src = g.url; }} />
                          <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors" />
                        </button>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            <div className="mt-6">
              <Card>
                <CardHeader>
                  <CardTitle>Logo do Site</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex flex-col md:flex-row items-start gap-4">
                    <div className="w-full md:w-64 h-20 bg-muted rounded overflow-hidden flex items-center justify-center">
                      {logoPreview ? (
                        <img src={logoPreview} alt="Logo atual" className="h-full object-contain" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-sm text-muted-foreground">Sem logo</div>
                      )}
                    </div>
                    <div className="space-y-2 w-full md:w-auto">
                      <Button variant="outline" onClick={handleToggleLogoPicker}>
                        {showLogoPicker ? 'Fechar seleção' : 'Escolher da galeria'}
                      </Button>
                      <div>
                        <Input type="file" accept="image/*" onChange={handleLogoUploadInput} />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="logo-url-input">URL da logo</Label>
                        <Input id="logo-url-input" value={logoInput} onChange={(e) => setLogoInput(e.target.value)} placeholder="https://..." />
                        <Button onClick={handleApplyLogoInput} disabled={!hotelId}>{hotelId ? 'Aplicar logo' : 'Carregando hotel...'}</Button>
                      </div>
                      <div className="space-y-2">
                        <Label>Tamanho da logo (%)</Label>
                        <div className="flex items-center gap-2">
                          <Input type="number" min={10} max={500} step={5} value={logoScalePercent}
                            onChange={(e) => setLogoScalePercent(Math.max(10, Math.min(500, Number(e.target.value) || 100)))}
                            className="w-28" />
                          <Button type="button" variant="secondary" onClick={async () => {
                            if (!hotelId) { toast({ title: 'Hotel indisponível', description: 'Tente novamente após carregar.', variant: 'destructive' }); return; }
                            try {
                              // Load current config to preserve hero image settings and other fields
                              let currentConfig: any = {
                                public_key: imagekitPub || undefined,
                                url_endpoint: imagekitUrlEndpoint || undefined,
                                auth_endpoint: imagekitAuthEndpoint || undefined,
                                delete_endpoint: imagekitDeleteEndpoint || undefined,
                              };
                              try {
                                const res = await functionsApi.getIntegrationSettings({ hotel_id: hotelId, provider: 'imagekit' as any });
                                const row = Array.isArray((res as any)?.data) ? (res as any).data[0] : (Array.isArray(res) ? res[0] : (res as any)?.data);
                                if (row && row.config) {
                                  const parsedConfig = typeof row.config === 'string' ? JSON.parse(row.config) : row.config;
                                  currentConfig = { ...parsedConfig };
                                }
                              } catch (e) {
                                console.warn('Could not load current integration config:', e);
                              }

                              const cfg = {
                                ...currentConfig,
                                logoScalePercent,
                              } as any;
                              await functionsApi.upsertIntegrationSetting({ hotel_id: hotelId, provider: 'imagekit', is_enabled: true, secret_ref: 'IMAGEKIT_PRIVATE_KEY', config: cfg });
                              try { window.dispatchEvent(new CustomEvent('hotelLogoScaleUpdated', { detail: logoScalePercent })); } catch {}
                              toast({ title: 'Tamanho salvo', description: `Logo em ${logoScalePercent}%` });
                            } catch (err: any) {
                              toast({ title: 'Erro ao salvar tamanho', description: err?.message || String(err), variant: 'destructive' });
                            }
                          }}>Salvar tamanho</Button>
                        </div>
                      </div>
                    </div>
                  </div>
                  {showLogoPicker && (
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                      {gallery.map((g) => (
                        <button key={g.url} type="button" onClick={() => applyLogoFromUrl(g.url)} className="relative group border rounded overflow-hidden">
                          <img src={(g as any).thumbnail || g.url} alt={g.name} className="w-full h-28 sm:h-32 md:h-40 object-cover group-hover:scale-105 transition-transform" loading="lazy" onError={(e:any) => { if (e?.currentTarget && e.currentTarget.src !== g.url) e.currentTarget.src = g.url; }} />
                          <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors" />
                        </button>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="gallery" className="mt-6">
            <div className="space-y-6">
              <h3 className="text-lg font-semibold">Upload de Imagens</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle>Enviar imagens</CardTitle>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleUpload} className="space-y-4">
                    <Input type="file" multiple accept="image/*" onChange={(e) => setFiles(e.target.files)} />
                    <div className="flex items-center gap-2">
                      <Button type="submit" disabled={uploading || !files || files.length === 0}>
                        {uploading ? 'Enviando...' : 'Fazer upload'}
                      </Button>
                      <Button type="button" variant="outline" onClick={async () => {
                        try {
                          await refreshGalleryFn();
                          toast({ title: 'Galeria recarregada' });
                        } catch (err:any) {
                          const msg = err?.message || String(err);
                          setGalleryError(msg);
                          toast({ title: 'Erro ao recarregar', description: msg, variant: 'destructive' });
                        }
                      }}>Recarregar galeria</Button>
                    </div>
                    {galleryError ? <div className="text-sm text-destructive">Erro: {galleryError}</div> : null}
                    <p className="text-sm text-muted-foreground">
                      Se ImageKit estiver configurado, os uploads irão para ele; caso contrário, usarão o Supabase Storage.
                    </p>
                    <div className="text-xs text-muted-foreground">
                      <div>Imagens encontradas: {gallery.length}</div>
                      <div>Fornecedores: {Array.from(new Set(gallery.map(g => g.provider))).join(', ') || '—'}</div>
                    </div>
                  </form>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Imagens</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap items-center gap-2 mb-4">
                    <Input placeholder="Buscar pelo nome..." value={search} onChange={(e) => setSearch(e.target.value)} className="max-w-xs" />
                    <div className="flex items-center gap-2 text-sm">
                      <Checkbox checked={onlyTagged} onCheckedChange={(v) => setOnlyTagged(!!v)} />
                      <span>Mostrar apenas etiquetadas</span>
                    </div>
                    <div className="ml-auto flex items-center gap-2 text-sm">
                      <Button variant="outline" size="sm" onClick={() => setSelectedKeys(visibleGallery.map(v => v.key))}>Selecionar visíveis</Button>
                      <Button variant="outline" size="sm" onClick={() => setSelectedKeys([])}>Limpar seleção</Button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 mb-4">
                    <Input placeholder="Etiqueta para aplicar/remover" value={bulkTag} onChange={(e) => setBulkTag(e.target.value)} className="max-w-xs" />
                    <Button size="sm" onClick={() => bulkApplyTag(bulkTag)} disabled={!bulkTag.trim() || selectedKeys.length === 0}>Aplicar aos selecionados</Button>
                    <Button size="sm" variant="outline" onClick={() => bulkRemoveTag(bulkTag)} disabled={!bulkTag.trim() || selectedKeys.length === 0}>Remover dos selecionados</Button>
                  </div>

                  {visibleGallery.length === 0 ? (
                    <p className="text-muted-foreground">Nenhuma imagem.</p>
                  ) : (
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                      {visibleGallery
                        .slice()
                        .sort((a, b) => {
                          const oa = (gIndex.items[a.key]?.order ?? Number.MAX_SAFE_INTEGER) as number;
                          const ob = (gIndex.items[b.key]?.order ?? Number.MAX_SAFE_INTEGER) as number;
                          if (oa !== ob) return oa - ob;
                          return a.item.url.localeCompare(b.item.url);
                        })
                        .map(({ item: g, meta, key }) => (
                        <div
                          key={key}
                          className="space-y-2"
                          draggable
                          onDragStart={(e) => {
                            e.dataTransfer.setData('text/plain', key);
                            e.currentTarget.classList.add('opacity-50');
                          }}
                          onDragEnd={(e) => e.currentTarget.classList.remove('opacity-50')}
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={(e) => {
                            e.preventDefault();
                            const from = e.dataTransfer.getData('text/plain');
                            if (!from || from === key) return;
                            const keys = visibleGallery.map((v) => v.key);
                            const fromIdx = keys.indexOf(from);
                            const toIdx = keys.indexOf(key);
                            if (fromIdx === -1 || toIdx === -1) return;
                            const reordered = [...keys];
                            const [moved] = reordered.splice(fromIdx, 1);
                            reordered.splice(toIdx, 0, moved);
                            // update orders sequentially
                            setGIndex((prev) => {
                              const next = { ...prev, items: { ...prev.items } } as GalleryIndex;
                              reordered.forEach((k, i) => {
                                const cur = next.items[k] || { url: findUrlByKey(k), filters: [] };
                                next.items[k] = { ...cur, order: i + 1, in_gallery: cur.in_gallery === false ? false : true };
                              });
                              return next;
                            });
                          }}
                        >
                          <div className="relative">
                            <img src={g.url} alt={g.name} className="w-full h-32 object-cover rounded" onError={(e:any) => {
                              try {
                                const img = e.currentTarget as HTMLImageElement;
                                // If stored in Supabase, try publicUrl by name
                                if (g.provider === 'supabase' && g.name) {
                                  try {
                                    const pub = supabase.storage.from('gallery').getPublicUrl(g.name).data?.publicUrl;
                                    if (pub && pub !== img.src) { img.src = pub; return; }
                                  } catch {}
                                }
                                // Try thumbnail (ImageKit) fallback
                                try {
                                  const thumb = makeThumbnail(g.url);
                                  if (thumb && thumb !== img.src) { img.src = thumb; return; }
                                } catch {}
                              } catch {}
                              try { e.currentTarget.src = '/placeholder.svg'; } catch {}
                            }} />
                            <div className="absolute top-2 left-2 bg-background/80 rounded px-2 py-1 text-xs flex items-center gap-2">
                              <Checkbox checked={selectedKeys.includes(key)} onCheckedChange={() => toggleSelect(key)} />
                              <span className="capitalize">{g.provider}</span>
                            </div>
                            <div className="absolute bottom-2 left-2 bg-background/80 rounded px-2 py-1 text-xs flex items-center gap-2">
                              <span>Ordem: {(gIndex.items[key]?.order ?? '-') as any}</span>
                            </div>
                          </div>
                          <div className="flex items-center justify-between text-xs text-muted-foreground">
                            <span className="truncate" title={g.name}>{g.name}</span>
                            <div className="flex items-center gap-2">
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => {
                                  const k = key;
                                  const cur = (gIndex.items[k] as any) || { url: g.url, filters: [] };
                                  setEditKey(k);
                                  setEditDesc(cur.description || '');
                                  setEditShow(!!cur.show_description);
                                  setEditOpen(true);
                                }}
                              >
                                Editar
                              </Button>
                              <Button variant="outline" size="sm" onClick={() => deleteImage(g)}>Excluir</Button>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 text-xs">
                            <Switch
                              checked={(gIndex.items[key]?.in_gallery !== false)}
                              onCheckedChange={(v) => {
                                setGIndex((prev) => {
                                  const cur = prev.items[key] || { url: g.url, filters: [] };
                                  return { ...prev, items: { ...prev.items, [key]: { ...cur, in_gallery: !!v } } } as GalleryIndex;
                                });
                              }}
                            />
                            <span>Visível na galeria</span>
                          </div>
                          {gIndex.filters.length > 0 && (
                            <div className="flex flex-wrap gap-2 pt-1">
                              {gIndex.filters.map((f) => (
                                <label key={f} className="flex items-center gap-1 text-xs">
                                  <Checkbox
                                    checked={meta.filters.includes(f)}
                                    onCheckedChange={() => toggleTag(g, f)}
                                  />
                                  <span>{f}</span>
                                </label>
                              ))}
                            </div>
                          )}
                          {meta.filters.length > 0 && (
                            <div className="flex flex-wrap gap-1">
                              {meta.filters.map((t) => (
                                <Badge key={t} variant="secondary">{t}</Badge>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              <Dialog open={editOpen} onOpenChange={setEditOpen}>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Editar imagem</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-3">
                    <div>
                      <Label>Descriç��o</Label>
                      <Textarea value={editDesc} onChange={(e) => setEditDesc(e.target.value)} placeholder="Texto descritivo da foto" />
                    </div>
                    <div className="flex items-center gap-2">
                      <Switch checked={editShow} onCheckedChange={(v) => setEditShow(!!v)} />
                      <Label>Mostrar descrição no site</Label>
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setEditOpen(false)}>Cancelar</Button>
                    <Button onClick={() => {
                      if (!editKey) { setEditOpen(false); return; }
                      const key = editKey;
                      setGIndex((prev) => {
                        const cur = prev.items[key] || { url: findUrlByKey(key), filters: [] };
                        const updated = { ...cur, description: editDesc.trim() || null, show_description: !!editShow };
                        return { ...prev, items: { ...prev.items, [key]: updated } } as GalleryIndex;
                      });
                      setEditOpen(false);
                    }}>Aplicar</Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>

              <Card>
                <CardHeader>
                  <CardTitle>Filtros da Galeria</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <Input value={newFilter} onChange={(e) => setNewFilter(e.target.value)} placeholder="Adicionar filtro (ex.: quartos)" className="w-full sm:w-auto" />
                    <Button onClick={addFilter} disabled={!newFilter.trim()} className="w-full sm:w-auto">Adicionar</Button>
                    <Button variant="outline" onClick={saveIndex} disabled={savingIndex} className="w-full sm:w-auto">{savingIndex ? 'Salvando...' : 'Salvar alterações'}</Button>
                  </div>
                  {gIndex.filters.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Nenhum filtro cadastrado.</p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {gIndex.filters.map((f) => (
                        <div key={f} className="flex items-center gap-2 border rounded px-2 py-1 text-sm">
                          <span>{f}</span>
                          <Button variant="ghost" size="sm" onClick={() => removeFilter(f)}>Remover</Button>
                        </div>
                      ))}
                    </div>
                  )}
                  <p className="text-xs text-muted-foreground">Somente imagens com pelo menos um filtro aparecerão na galeria pública.</p>
                </CardContent>
              </Card>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="rooms" className="mt-6">
            <RoomsAdmin />
          </TabsContent>

          <TabsContent value="rooms-list" className="mt-6">
            <RoomsPanel hotelId={hotelId} />
          </TabsContent>

          <TabsContent value="room-types" className="mt-6">
            <RoomTypesPanel hotelId={hotelId} />
          </TabsContent>

          <TabsContent value="products" className="mt-6">
            <ProductsPanel hotelId={hotelId} />
          </TabsContent>

          <TabsContent value="reservations" className="mt-6">
            <ReservationsPanel hotelId={hotelId} />
          </TabsContent>

          <TabsContent value="payments" className="mt-6">
            <PaymentsPanel hotelId={hotelId} />
          </TabsContent>

          <TabsContent value="reviews" className="mt-6">
            <ReviewsPanel hotelId={hotelId} />
          </TabsContent>

          <TabsContent value="qr" className="mt-6">
            <QrCodesPanel />
          </TabsContent>

          <TabsContent value="integrations" className="mt-6 hidden">
            <Card>
              <CardHeader>
                <CardTitle>Integra��ões por hotel</CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <p className="text-sm text-muted-foreground">
                  Configure cada provedor. Campos secretos devem ser definidos no backend e referenciados por <code>secret_ref</code>.
                </p>
                <div className="space-y-6">
                  {integrations.map((row, idx) => (
                    <div key={row.provider} className="border rounded-lg p-4">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <h3 className="font-semibold capitalize">{row.provider.replace('_', ' ')}</h3>
                        <div className="flex flex-wrap items-center gap-2">
                          <Switch
                            checked={row.is_enabled}
                            onCheckedChange={(v) => {
                              const next = [...integrations];
                              next[idx] = { ...row, is_enabled: !!v };
                              setIntegrations(next);
                            }}
                          />
                          <span className="text-sm text-muted-foreground">Ativo</span>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                        <div>
                          <Label>secret_ref (nome da variável no backend)</Label>
                          <Input
                            value={row.secret_ref}
                            onChange={(e) => {
                              const next = [...integrations];
                              next[idx] = { ...row, secret_ref: e.target.value };
                              setIntegrations(next);
                            }}
                            placeholder="NETLIFY_MP_ACCESS_TOKEN"
                          />
                        </div>
                        <div className="md:col-span-2">
                          <Label>Config (JSON)</Label>
                          <Textarea
                            rows={6}
                            value={row.configJson}
                            onChange={(e) => {
                              const next = [...integrations];
                              next[idx] = { ...row, configJson: e.target.value };
                              setIntegrations(next);
                            }}
                            placeholder='{"public_key":"...","url_endpoint":"..."}'
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <Button onClick={saveAllIntegrations} disabled={!hotelId || savingIntegrations} className="w-full sm:w-auto">
                    {savingIntegrations ? 'Salvando...' : 'Salvar todas'}
                  </Button>
                </div>
                <p className="text-sm text-muted-foreground">
                  Ex.: Mercado Pago (deixe por último): defina secret_ref para o access token no backend e armazene apenas chaves públicas no config.
                </p>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="notifications" className="mt-6">
            <Card>
              <CardHeader>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <CardTitle>Notificaç���es em tempo real</CardTitle>
                  <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                    <span className="text-xs text-muted-foreground hidden sm:block">Últimas 24h</span>
                    <Button size="sm" variant="outline" onClick={clearRealtime}>Limpar</Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {loadingNotifs ? (
                  <p className="text-sm text-muted-foreground">Carregando...</p>
                ) : notifs.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Sem notificações.</p>
                ) : (
                  <>
                    <div className="space-y-2">
                      {paginatedNotifs.map((n) => (
                        <div key={n.id} className="flex flex-col gap-3 border rounded-md p-3 sm:flex-row sm:items-center sm:justify-between">
                          <div className="min-w-0 space-y-1">
                            <div className="text-sm font-medium truncate">{n.provider} • {n.template}</div>
                            <div className="text-xs text-muted-foreground break-words leading-relaxed sm:truncate">{n.to_email || '—'}{n.reservation_id ? ` • reserva ${n.reservation_id}` : ''}</div>
                            <div className="text-[10px] text-muted-foreground">{new Date(n.created_at).toLocaleString()}</div>
                          </div>
                          <Badge variant={n.status === 'failed' ? 'destructive' : n.status === 'sent' ? 'default' : 'secondary'} className="shrink-0 self-start capitalize sm:self-auto">
                            {n.status}
                          </Badge>
                        </div>
                      ))}
                    </div>
                    <div className="mt-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                      <div className="text-sm text-muted-foreground">
                        Mostrando {notifRangeFrom}-{notifRangeTo} de {notifs.length} notificações
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Button variant="outline" size="sm" onClick={() => setNotifPage(1)} disabled={currentNotifPage === 1}>
                          Primeira
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => setNotifPage(currentNotifPage - 1)} disabled={currentNotifPage === 1}>
                          Anterior
                        </Button>
                        <div className="text-sm text-muted-foreground">
                          Página {currentNotifPage} de {totalNotifPages}
                        </div>
                        <Button variant="outline" size="sm" onClick={() => setNotifPage(currentNotifPage + 1)} disabled={currentNotifPage === totalNotifPages}>
                          Próxima
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => setNotifPage(totalNotifPages)} disabled={currentNotifPage === totalNotifPages}>
                          Última
                        </Button>
                      </div>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
            <div className="mt-6">
              <NotificationsManager hotelId={hotelId} />
            </div>
          </TabsContent>

          <TabsContent value="settings" className="mt-6">
            <Card>
              <CardHeader>
                <CardTitle>Chaves e Configurações (dev)</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-warning">Não armazene chaves secretas no frontend em produção. Use variáveis de ambiente.</p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label>SUPABASE_URL</Label>
                    <Input value={supabaseUrl} onChange={(e) => setSupabaseUrl(e.target.value)} placeholder="https://xxxxx.supabase.co" />
                  </div>
                  <div>
                    <Label>SUPABASE_ANON_KEY</Label>
                    <Input type="password" value={supabaseAnon} onChange={(e) => setSupabaseAnon(e.target.value)} />
                  </div>
                  <div>
                    <Label>RESEND_API_KEY</Label>
                    <Input type="password" value={resendKey} onChange={(e) => setResendKey(e.target.value)} />
                  </div>
                  <div>
                    <Label>MERCADOPAGO_PUBLIC_KEY</Label>
                    <Input type="password" value={mpPublic} onChange={(e) => setMpPublic(e.target.value)} />
                  </div>
                  <div>
                    <Label>MERCADOPAGO_ACCESS_TOKEN</Label>
                    <Input type="password" value={mpAccess} onChange={(e) => setMpAccess(e.target.value)} />
                  </div>
                  <div>
                    <Label>IMAGEKIT_PUBLIC_KEY</Label>
                    <Input type="password" value={imagekitPub} onChange={(e) => setImagekitPub(e.target.value)} />
                  </div>
                  <div>
                    <Label>IMAGEKIT_PRIVATE_KEY (não usar no front em produção)</Label>
                    <Input type="password" value={imagekitPriv} onChange={(e) => setImagekitPriv(e.target.value)} />
                  </div>
                  <div>
                    <Label>IMAGEKIT_URL_ENDPOINT</Label>
                    <Input value={imagekitUrlEndpoint} onChange={(e) => setImagekitUrlEndpoint(e.target.value)} placeholder="https://ik.imagekit.io/your_id" />
                  </div>
                  <div>
                    <Label>IMAGEKIT_AUTH_ENDPOINT (backend)</Label>
                    <Input value={imagekitAuthEndpoint} onChange={(e) => setImagekitAuthEndpoint(e.target.value)} placeholder="https://...functions.supabase.co/functions/v1/imagekit-auth" />
                  </div>
                  <div>
                    <Label>IMAGEKIT_DELETE_ENDPOINT (backend)</Label>
                    <Input value={imagekitDeleteEndpoint} onChange={(e) => setImagekitDeleteEndpoint(e.target.value)} placeholder="https://...functions.supabase.co/functions/v1/imagekit-delete" />
                  </div>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <Button onClick={saveSettings} className="w-full sm:w-auto">Salvar</Button>
                  <Button variant="outline" onClick={clearSettings} className="w-full sm:w-auto">Limpar</Button>
                </div>

                <div className="mt-4 border rounded p-4 bg-muted/50">
                  <h4 className="font-semibold mb-2">Habilitar RLS em public.home_room_cards</h4>
                  <p className="text-sm text-muted-foreground mb-3">Clique para aplicar políticas de Row Level Security na tabela <code>public.home_room_cards</code>. Requer que a Edge Function <code>enable-room-rls</code> esteja implantada no seu projeto Supabase.</p>
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <Button onClick={handleEnableRls} disabled={rlsApplying} className="w-full sm:w-auto">
                      {rlsApplying ? 'Aplicando RLS...' : 'Aplicar RLS'}
                    </Button>
                    <a className="text-sm text-muted-foreground" href="https://supabase.com/docs/guides/functions" target="_blank" rel="noreferrer">Como implantar funções</a>
                  </div>
                </div>

                <p className="text-sm text-muted-foreground">
                  Crie o AUTH endpoint com Netlify Functions ou Supabase Edge Functions para gerar signature/token/expire.
                </p>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* Reservation Modal */}
      <ReservationModal 
        open={showReservationModal} 
        onOpenChange={setShowReservationModal} 
      />
    </div>
  );
};

export default Admin;
