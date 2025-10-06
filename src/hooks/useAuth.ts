import { useEffect, useState } from 'react';
import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

export const useAuth = () => {
  const [user, setUser] = useState<Awaited<ReturnType<typeof supabase.auth.getUser>>['data']['user'] | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    supabase.auth.getUser().then(({ data }) => {
      if (!mounted) return;
      setUser(data.user ?? null);
      setLoading(false);
    });
    const { data: subscription } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });
    return () => {
      mounted = false;
      subscription.subscription.unsubscribe();
    };
  }, []);

  const ADMIN_UIDS = new Set<string>(['cc141dbd-1eed-40d3-b1cc-33283ce2ea70']);
  const isAdmin = !!user && (
    ((user.app_metadata as any)?.role === 'admin') || 
    ((user.app_metadata as any)?.roles && Array.isArray((user.app_metadata as any).roles) && (user.app_metadata as any).roles.includes('admin')) ||
    ADMIN_UIDS.has(user.id)
  );

  return { user, loading, isAdmin };
};
