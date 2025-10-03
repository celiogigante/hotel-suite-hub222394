import useEmblaCarousel from 'embla-carousel-react';
import { useEffect, useState, useCallback } from 'react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';

export type LightboxImage = { url: string; alt?: string };

export function LightboxCarousel({
  images,
  startIndex,
  open,
  onOpenChange,
}: {
  images: LightboxImage[];
  startIndex: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [emblaRef, embla] = useEmblaCarousel({ loop: true, startIndex });
  const [selected, setSelected] = useState(startIndex);

  useEffect(() => {
    if (!embla) return;
    const onSelect = () => setSelected(embla.selectedScrollSnap());
    embla.on('select', onSelect);
    onSelect();
    return () => { embla.off('select', onSelect); };
  }, [embla]);

  useEffect(() => {
    if (embla && open) embla.scrollTo(startIndex, true);
  }, [embla, open, startIndex]);

  const prev = useCallback(() => embla?.scrollPrev(), [embla]);
  const next = useCallback(() => embla?.scrollNext(), [embla]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (!open) return;
      if (e.key === 'ArrowLeft') prev();
      if (e.key === 'ArrowRight') next();
      if (e.key === 'Escape') onOpenChange(false);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, prev, next, onOpenChange]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="p-0 max-w-[90vw] md:max-w-5xl lg:max-w-6xl bg-black/90 border-none">
        <div className="relative">
          <button aria-label="Fechar" onClick={() => onOpenChange(false)} className="absolute right-3 top-3 z-20 rounded-md bg-black/60 p-2 text-white hover:bg-black/80">
            <X className="w-5 h-5" />
          </button>

          <div className="overflow-hidden" ref={emblaRef}>
            <div className="flex">
              {images.map((img, i) => (
                <div key={i} className="min-w-0 flex-[0_0_100%]">
                  <div className="flex items-center justify-center bg-black">
                    <img src={img.url} alt={img.alt || ''} className="max-h-[80vh] w-auto h-auto object-contain mx-auto select-none" />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="absolute inset-y-0 left-0 right-0 flex items-center justify-between px-2">
            <Button variant="secondary" className="bg-black/60 text-white hover:bg-black/80" size="icon" onClick={prev}>
              <ChevronLeft className="w-5 h-5" />
            </Button>
            <Button variant="secondary" className="bg-black/60 text-white hover:bg-black/80" size="icon" onClick={next}>
              <ChevronRight className="w-5 h-5" />
            </Button>
          </div>

          <div className="absolute bottom-2 left-1/2 -translate-x-1/2 text-white text-xs bg-black/50 rounded px-2 py-0.5">
            {selected + 1} / {images.length}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
