import { CheckCircle2, Calendar, Users, CreditCard, Lock, BarChart3, Globe, Smartphone } from 'lucide-react';

import { useI18n } from '@/i18n';

export default function FeaturesSection() {
  const { t } = useI18n();
  const features = [
    { icon: Calendar, title: t('sections.features.items.booking.title'), desc: t('sections.features.items.booking.desc') },
    { icon: Users, title: t('sections.features.items.frontdesk.title'), desc: t('sections.features.items.frontdesk.desc') },
    { icon: CreditCard, title: t('sections.features.items.payments.title'), desc: t('sections.features.items.payments.desc') },
    { icon: Lock, title: t('sections.features.items.security.title'), desc: t('sections.features.items.security.desc') },
    { icon: BarChart3, title: t('sections.features.items.reports.title'), desc: t('sections.features.items.reports.desc') },
    { icon: Globe, title: t('sections.features.items.i18n.title'), desc: t('sections.features.items.i18n.desc') },
    { icon: Smartphone, title: t('sections.features.items.responsive.title'), desc: t('sections.features.items.responsive.desc') },
    { icon: CheckCircle2, title: t('sections.features.items.integrations.title'), desc: t('sections.features.items.integrations.desc') },
  ];

  return (
    <section id="features" className="py-16 sm:py-24 bg-primary/10 backdrop-blur">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12">
          <h2 className="text-3xl md:text-4xl font-bold tracking-tight text-primary">{t('sections.features.title')}</h2>
          <p className="mt-3 max-w-2xl mx-auto text-white/90">{t('sections.features.subtitle')}</p>
        </div>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {features.map(({ icon: Icon, title, desc }) => (
            <div key={title} className="rounded-xl border bg-card p-6 shadow-sm hover:shadow-md transition-shadow">
              <div className="flex items-center gap-3 mb-3">
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="font-semibold text-lg">{title}</h3>
              </div>
              <p className="text-sm text-muted-foreground">{desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
