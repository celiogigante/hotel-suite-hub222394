import React, { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Star } from 'lucide-react';

type Review = {
  id: string;
  hotel_id: string;
  user_id?: string | null;
  rating: number;
  comment?: string | null;
  status: string;
  is_featured: boolean;
  created_at: string;
};

export default function ReviewsTest() {
  const [rows, setRows] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      setLoading(true);
      try {
        const { data, error } = await (supabase as any).from('reviews').select('*').order('created_at', { ascending: false }).limit(50);
        if (error) throw error;
        if (mounted) setRows(data || []);
      } catch (err: any) {
        if (mounted) setError(err?.message || String(err));
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, []);

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <h1 className="text-2xl font-bold mb-4">Reviews Test Page</h1>
      <Card>
        <CardHeader>
          <CardTitle>Reviews (direct DB read)</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div>Loading…</div>
          ) : error ? (
            <div className="text-red-600">Error: {error}</div>
          ) : rows.length === 0 ? (
            <div className="text-muted-foreground">No reviews found.</div>
          ) : (
            <div className="space-y-4">
              {rows.map((r) => (
                <div key={r.id} className="border rounded p-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-1 text-yellow-400">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star key={i} className={i < (r.rating || 0) ? 'w-4 h-4 fill-yellow-400 text-yellow-400' : 'w-4 h-4'} />
                        ))}
                      </div>
                      <div className="text-sm text-muted-foreground">{new Date(r.created_at).toLocaleString()}</div>
                    </div>
                    <div>
                      <Badge variant={r.status === 'approved' ? 'success' : r.status === 'pending' ? 'secondary' : 'destructive'}>{r.status}</Badge>
                    </div>
                  </div>
                  <div className="mt-2 text-sm">{r.comment || '—'}</div>
                  <div className="mt-2 text-xs text-muted-foreground">hotel: {r.hotel_id} {r.user_id ? `• user: ${r.user_id}` : ''}</div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
