import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ReactNode } from 'react';

type StatCardProps = {
  title: string;
  value: ReactNode;
  description?: string;
};

export const StatCard = ({ title, value, description }: StatCardProps) => (
  <Card>
    <CardHeader>
      <CardTitle className="text-base text-muted-foreground">{title}</CardTitle>
    </CardHeader>
    <CardContent>
      <div className="text-3xl font-bold">{value}</div>
      {description && <p className="text-sm text-muted-foreground mt-2">{description}</p>}
    </CardContent>
  </Card>
);
