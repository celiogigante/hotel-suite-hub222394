import { useHotel } from '@/hooks/useHotel';
import functionsApi from '@/lib/functionsApi';
import { Card, CardContent } from '@/components/ui/card';
import { Star } from 'lucide-react';

interface Review { id: string; user_id: string; hotel_id: string; rating: number; comment: string | null; is_featured: boolean; created_at?: string; }

export default function ReviewsSection() {
  const { hotelId } = useHotel();
  const [rows, setRows] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await functionsApi.getReviews({ hotel_id: hotelId || undefined, status: 'approved' });
        const data: Review[] = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
        if (active) setRows(data);
      } catch {
        if (active) setRows([]);
      } finally { if (active) setLoading(false); }
    })();
    return () => { active = false; };
  }, [hotelId]);

  const display = rows.slice().sort((a,b) => Number(b.is_featured) - Number(a.is_featured));

  return (
    <section className="py-20 px-4 sm:px-6 lg:px-8 bg-background/70">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-12">
          <h2 className="text-4xl md:text-5xl font-bold">Avaliações dos <span className="text-primary">Clientes</span></h2>
          <p className="text-muted-foreground max-w-2xl mx-auto">Opiniões reais de quem já se hospedou conosco.</p>
        </div>

        {loading ? (
          <p className="text-center text-muted-foreground">Carregando...</p>
        ) : display.length === 0 ? (
          <p className="text-center text-muted-foreground">Ainda não há avaliações publicadas.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {display.map((r) => (
              <Card key={r.id} className={`border-border/50 ${r.is_featured ? 'ring-1 ring-primary' : ''}`}>
                <CardContent className="p-6 space-y-3">
                  <div className="flex items-center gap-1 text-yellow-400">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star key={i} className={`w-4 h-4 ${i < (r.rating || 0) ? 'fill-yellow-400' : ''}`} />
                    ))}
                  </div>
                  <p className="text-sm text-foreground">{r.comment || 'Sem comentário.'}</p>
                  <div className="text-xs text-muted-foreground">{new Date(r.created_at || Date.now()).toLocaleDateString()}</div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
