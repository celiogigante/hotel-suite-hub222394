import { useEffect, useMemo, useState } from 'react';
import { Star } from 'lucide-react';

import functionsApi, { type Review } from '@/lib/functionsApi';
import { useHotel } from '@/hooks/useHotel';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

import { useI18n } from '@/i18n';

export default function ReviewsSection() {
  const { hotelId } = useHotel();
  const [rows, setRows] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const { t, locale } = useI18n();

  useEffect(() => {
    let active = true;
    (async () => {
      if (!hotelId) {
        setLoading(false);
        return;
      }
      try {
        const res = await functionsApi.getReviews({ hotel_id: hotelId, status: 'approved' });
        if (!res) {
          if (active) setRows([]);
          return;
        }
        if ((res as any).ok === false) {
          if (active) setRows([]);
          return;
        }
        const data = Array.isArray((res as any)?.data)
          ? ((res as any).data as Review[])
          : Array.isArray(res)
            ? (res as Review[])
            : [];
        if (active) setRows(data);
      } catch {
        if (active) setRows([]);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [hotelId]);

  const dateFormatter = useMemo(() => {
    const map: Record<string, string> = { pt: 'pt-BR', en: 'en-US', es: 'es-ES' };
    return new Intl.DateTimeFormat(map[locale] || 'pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
  }, [locale]);

  const summary = useMemo(() => {
    if (!rows.length) return { average: 0, count: 0 };
    const total = rows.reduce((acc, item) => acc + (item.rating || 0), 0);
    return { average: Number((total / rows.length).toFixed(1)), count: rows.length };
  }, [rows]);

  const displaySorted = useMemo(
    () => rows.slice().sort((a, b) => Number(b.is_featured) - Number(a.is_featured) || (b.rating || 0) - (a.rating || 0)),
    [rows],
  );

  const [visibleCount, setVisibleCount] = useState<number>(6);
  useEffect(() => {
    const calc = () => {
      const w = typeof window !== 'undefined' ? window.innerWidth : 1024;
      if (w < 640) return 4; // mobile
      if (w < 1024) return 6; // tablets/md
      return 9; // desktop/lg
    };
    const update = () => setVisibleCount(calc());
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  const display = useMemo(() => displaySorted.slice(0, visibleCount), [displaySorted, visibleCount]);
  const canShowMore = useMemo(() => displaySorted.length > visibleCount, [displaySorted.length, visibleCount]);

  return (
    <section id="reviews" className="py-20 px-4 sm:px-6 lg:px-8 bg-primary/10 backdrop-blur-sm">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-12 space-y-4">
          <h2 className="text-4xl md:text-5xl font-bold text-white">
            {t('sections.reviews.titlePrefix')} <span className="text-primary">{t('sections.reviews.titleHighlight')}</span>
          </h2>
          <p className="max-w-2xl mx-auto text-white/90">
            {t('sections.reviews.subtitle')}
          </p>
          {!loading && summary.count > 0 && (
            <div className="flex justify-center">
              <div className="flex items-center gap-4 rounded-full border border-border/40 bg-card px-6 py-3 shadow-elegant">
                <div className="flex items-center gap-2 text-2xl font-semibold text-primary">
                  <Star className="w-6 h-6 fill-primary text-primary" />
                  {summary.average.toFixed(1)}
                </div>
                <span className="text-sm text-muted-foreground">
                  {summary.count} {summary.count === 1 ? t('sections.reviews.singular') : t('sections.reviews.plural')}
                </span>
              </div>
            </div>
          )}
        </div>

        {loading ? (
          <p className="text-center text-muted-foreground">{t('sections.reviews.loading')}</p>
        ) : display.length === 0 ? (
          <p className="text-center text-muted-foreground">{t('sections.reviews.empty')}</p>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {display.map((review) => (
                <Card
                  key={review.id}
                  className={
                    review.is_featured
                      ? 'border-border/50 ring-1 ring-primary/70 shadow-lg shadow-primary/10 transition-shadow'
                      : 'border-border/50'
                  }
                >
                  <CardContent className="p-6 space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1 text-yellow-400">
                        {Array.from({ length: 5 }).map((_, index) => (
                          <Star
                            key={index}
                            className={index < (review.rating || 0) ? 'w-4 h-4 fill-yellow-400 text-yellow-400' : 'w-4 h-4'}
                          />
                        ))}
                      </div>
                      {review.is_featured && <Badge variant="outline" className="text-xs uppercase tracking-wide text-primary">{t('sections.reviews.featured')}</Badge>}
                    </div>
                    <p className="text-sm leading-relaxed text-foreground">
                      {review.comment && review.comment.length > 0 ? review.comment : t('sections.reviews.noComment')}
                    </p>
                    <div className="text-xs text-muted-foreground">
                      {review.created_at ? dateFormatter.format(new Date(review.created_at)) : t('sections.reviews.recent')}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
            {canShowMore && (
              <div className="mt-10 flex justify-center">
                <Button size="lg" onClick={() => setVisibleCount(displaySorted.length)}>
                  {t('sections.reviews.viewMore')}
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
