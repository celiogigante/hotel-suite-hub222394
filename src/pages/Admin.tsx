import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

const Admin = () => {
  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <Card className="w-full max-w-2xl">
        <CardHeader>
          <CardTitle>Painel Administrativo</CardTitle>
        </CardHeader>
        <CardContent>
          <p>Bem-vindo! Use este espaço para gerenciar o sistema.</p>
        </CardContent>
      </Card>
    </div>
  );
};

export default Admin;
