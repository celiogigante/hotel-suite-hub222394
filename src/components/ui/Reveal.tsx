import { PropsWithChildren, useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

export type RevealProps = PropsWithChildren<{
  className?: string;
  as?: keyof JSX.IntrinsicElements;
  threshold?: number;
}>;

export default function Reveal({ className, as: Tag = 'div', children, threshold = 0.15 }: RevealProps) {
  const ref = useRef<HTMLElement | null>(null);
  const [show, setShow] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            setShow(true);
            io.disconnect();
          }
        });
      },
      { threshold }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [threshold]);

  const Component = Tag as any;
  
  return (
    <Component
      ref={ref}
      className={cn(
        'transform transition-all duration-700 ease-out will-change-[opacity,transform]',
        show ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 translate-y-6 scale-[0.98]',
        className
      )}
    >
      {children}
    </Component>
  );
}
