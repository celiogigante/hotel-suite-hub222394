import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { supabase, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from '@/integrations/supabase/client';
import { useHotel } from '@/hooks/useHotel';

// Template de email do admin
const getAdminEmailTemplate = (data: any) => {
  const whatsappPhone = (data.customer_phone || '').replace(/\D/g, '');
  const whatsappLink = whatsappPhone ? `https://wa.me/55${whatsappPhone}?text=${encodeURIComponent('Olá! Recebi sua reserva #' + data.reservation_id)}` : '';
  return `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><style>body{font-family:Arial,sans-serif;line-height:1.6;color:#1e293b}.container{max-width:600px;margin:0 auto;padding:20px}.header{background:#0ea5e9;color:white;padding:20px;text-align:center;border-radius:8px 8px 0 0}h1{margin:0;font-size:24px}.content{background:#f8fafc;padding:30px;border-radius:0 0 8px 8px}.info-row{margin:15px 0;padding:12px;background:white;border-radius:6px}.label{font-weight:bold;color:#64748b;font-size:12px;text-transform:uppercase}.value{font-size:16px;margin-top:4px;color:#1e293b}.btn{display:inline-block;background:#25d366;color:white;padding:14px 28px;text-decoration:none;border-radius:6px;margin:20px 0;font-weight:bold}</style></head>
<body><div class="container"><div class="header"><h1>🎉 Nova Reserva Recebida!</h1></div><div class="content"><p>Uma nova reserva foi confirmada em ${data.hotel_name || 'seu hotel'}.</p><div class="info-row"><div class="label">Código da Reserva</div><div class="value">#${data.reservation_id}</div></div><div class="info-row"><div class="label">Cliente</div><div class="value">${data.customer_name}</div></div><div class="info-row"><div class="label">E-mail</div><div class="value">${data.to_customer}</div></div>${data.customer_phone ? `<div class="info-row"><div class="label">Telefone</div><div class="value">${data.customer_phone}</div></div>` : ''}<div class="info-row"><div class="label">Check-in / Check-out</div><div class="value">${data.check_in} até ${data.check_out}</div></div><div class="info-row"><div class="label">Período</div><div class="value">${data.nights} noite(s) | ${data.guests || 1} hóspede(s)</div></div><div class="info-row"><div class="label">Quarto</div><div class="value">${data.room_type_name}</div></div><div class="info-row"><div class="label">Valor Total</div><div class="value" style="font-size:20px;color:#0ea5e9">R$ ${data.total_brl}</div></div>${whatsappLink ? `<a href="${whatsappLink}" class="btn">💬 Entrar em contato via WhatsApp</a>` : ''}<p style="margin-top:30px;color:#64748b;font-size:14px">Acesse o painel administrativo para mais detalhes.</p></div></div></body>
</html>`;
};

// Template de email do cliente
const getCustomerEmailTemplate = (data: any) => {
  return `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><style>body{font-family:Arial,sans-serif;line-height:1.6;color:#1e293b}.container{max-width:600px;margin:0 auto;padding:20px}.header{background:linear-gradient(135deg,#0ea5e9,#06b6d4);color:white;padding:40px 20px;text-align:center;border-radius:8px 8px 0 0}h1{margin:0;font-size:28px}.subtitle{margin-top:10px;opacity:0.9}.content{background:white;padding:30px;border:1px solid #e2e8f0;border-radius:0 0 8px 8px}.welcome{font-size:18px;color:#0ea5e9;font-weight:bold;margin-bottom:20px}.info-box{background:#f8fafc;padding:20px;border-radius:8px;margin:20px 0}.info-row{display:flex;justify-content:space-between;padding:10px 0;border-bottom:1px solid #e2e8f0}.info-row:last-child{border:none}.label{color:#64748b;font-weight:600}.value{color:#1e293b;font-weight:bold}.total{background:#0ea5e9;color:white;padding:15px;border-radius:6px;text-align:center;font-size:20px;margin:20px 0}.footer{text-align:center;color:#64748b;margin-top:30px;font-size:14px}</style></head>
<body><div class="container"><div class="header"><h1>✨ Reserva Confirmada!</h1><div class="subtitle">Estamos ansiosos para recebê-lo(a)</div></div><div class="content"><div class="welcome">Olá, ${data.customer_name}!</div><p>Sua reserva foi confirmada com sucesso! Abaixo estão os detalhes da sua estadia:</p><div class="info-box"><div class="info-row"><span class="label">Código da Reserva:</span><span class="value">#${data.reservation_id}</span></div><div class="info-row"><span class="label">Hotel:</span><span class="value">${data.hotel_name || 'Hotel'}</span></div><div class="info-row"><span class="label">Check-in:</span><span class="value">${data.check_in}</span></div><div class="info-row"><span class="label">Check-out:</span><span class="value">${data.check_out}</span></div><div class="info-row"><span class="label">Noites:</span><span class="value">${data.nights}</span></div><div class="info-row"><span class="label">Tipo de Quarto:</span><span class="value">${data.room_type_name}</span></div></div><div class="total">💰 Valor Total: R$ ${data.total_brl}</div><p style="margin-top:30px">Se tiver alguma dúvida ou precisar fazer alterações, entre em contato conosco respondendo este e-mail.</p><p>Aguardamos você com todo carinho! 🏨</p><div class="footer"><p>Este é um e-mail automático de confirmação.</p><p style="margin-top:10px"><strong>${data.hotel_name || 'Hotel'}</strong></p></div></div></div></body>
</html>`;
};

const TestNotify = () => {
  const { hotel } = useHotel();
  
  // Dados de teste
  const [testData, setTestData] = useState({
    reservation_id: 'TEST-' + Math.random().toString(36).slice(2, 8).toUpperCase(),
    customer_name: 'João Silva',
    customer_phone: '21987654321',
    to_customer: 'cliente@teste.com',
    to_admin: 'admin@hotel.com',
    check_in: '2025-11-15',
    check_out: '2025-11-18',
    nights: 3,
    guests: 2,
    total_brl: '890.00',
    room_type_name: 'Suíte Luxo',
    hotel_name: hotel?.name || 'Hotel Brasil',
  });

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [processResult, setProcessResult] = useState<any>(null);

  const updateTestData = (field: string, value: string | number) => {
    setTestData(prev => ({ ...prev, [field]: value }));
  };

  const sendTestEmail = async (type: 'admin' | 'customer' | 'both') => {
    setLoading(true);
    setResult(null);
    setProcessResult(null);

    try {
      const fnBase = SUPABASE_URL.replace('.supabase.co', '.functions.supabase.co');
      const url = `${fnBase}/functions/v1/notify-reservation`;

      const payload = {
        hotel_id: hotel?.id || 'test-hotel-id',
        reservation_id: testData.reservation_id,
        to_admin: testData.to_admin,
        to_customer: testData.to_customer,
        customer_name: testData.customer_name,
        customer_phone: testData.customer_phone,
        check_in: testData.check_in,
        check_out: testData.check_out,
        nights: testData.nights,
        guests: testData.guests,
        total: parseFloat(testData.total_brl),
        room_type_name: testData.room_type_name,
        hotel_name: testData.hotel_name,
        domain: hotel?.domain || 'localhost',
        send_subdomain: hotel?.domain ? (hotel.domain.startsWith('www.') ? `send.${hotel.domain}` : `send.www.${hotel.domain}`) : null,
      };

      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`, apikey: SUPABASE_PUBLISHABLE_KEY },
        body: JSON.stringify(payload),
      });

      const data = await response.json();
      setResult({ status: response.status, ok: response.ok, data });

      // Aguarda um pouco e chama o process-notifications
      setTimeout(async () => {
        try {
          const processUrl = `${fnBase}/functions/v1/process-notifications`;
          const processResponse = await fetch(processUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`, apikey: SUPABASE_PUBLISHABLE_KEY },
            body: '{}',
          });
          const processData = await processResponse.json();
          setProcessResult({ status: processResponse.status, ok: processResponse.ok, data: processData });
        } catch (e: any) {
          setProcessResult({ error: e.message });
        }
      }, 1000);

    } catch (e: any) {
      setResult({ error: e.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-6xl mx-auto">
        <Card>
          <CardHeader>
            <CardTitle>🧪 Teste de Envio de E-mails</CardTitle>
            <p className="text-sm text-muted-foreground">
              Configure os dados abaixo e visualize os templates dos e-mails de confirmação
            </p>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="config" className="w-full">
              <TabsList className="grid w-full grid-cols-4">
                <TabsTrigger value="config">⚙️ Configuração</TabsTrigger>
                <TabsTrigger value="preview-admin">📧 Email Admin</TabsTrigger>
                <TabsTrigger value="preview-customer">✉️ Email Cliente</TabsTrigger>
                <TabsTrigger value="results">📊 Resultados</TabsTrigger>
              </TabsList>

              <TabsContent value="config" className="space-y-6">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Nome do Hotel</Label>
                    <Input
                      value={testData.hotel_name}
                      onChange={(e) => updateTestData('hotel_name', e.target.value)}
                    />
                  </div>
                  <div>
                    <Label>Código da Reserva</Label>
                    <Input
                      value={testData.reservation_id}
                      onChange={(e) => updateTestData('reservation_id', e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Nome do Cliente</Label>
                    <Input
                      value={testData.customer_name}
                      onChange={(e) => updateTestData('customer_name', e.target.value)}
                    />
                  </div>
                  <div>
                    <Label>Telefone do Cliente (WhatsApp)</Label>
                    <Input
                      value={testData.customer_phone}
                      onChange={(e) => updateTestData('customer_phone', e.target.value)}
                      placeholder="21987654321"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>E-mail do Cliente</Label>
                    <Input
                      value={testData.to_customer}
                      onChange={(e) => updateTestData('to_customer', e.target.value)}
                      placeholder="cliente@email.com"
                    />
                  </div>
                  <div>
                    <Label>E-mail do Admin (Hotel)</Label>
                    <Input
                      value={testData.to_admin}
                      onChange={(e) => updateTestData('to_admin', e.target.value)}
                      placeholder="admin@hotel.com"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <Label>Check-in</Label>
                    <Input
                      type="date"
                      value={testData.check_in}
                      onChange={(e) => updateTestData('check_in', e.target.value)}
                    />
                  </div>
                  <div>
                    <Label>Check-out</Label>
                    <Input
                      type="date"
                      value={testData.check_out}
                      onChange={(e) => updateTestData('check_out', e.target.value)}
                    />
                  </div>
                  <div>
                    <Label>Noites</Label>
                    <Input
                      type="number"
                      value={testData.nights}
                      onChange={(e) => updateTestData('nights', parseInt(e.target.value))}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <Label>Hóspedes</Label>
                    <Input
                      type="number"
                      value={testData.guests}
                      onChange={(e) => updateTestData('guests', parseInt(e.target.value))}
                    />
                  </div>
                  <div>
                    <Label>Tipo de Quarto</Label>
                    <Input
                      value={testData.room_type_name}
                      onChange={(e) => updateTestData('room_type_name', e.target.value)}
                    />
                  </div>
                  <div>
                    <Label>Valor Total (R$)</Label>
                    <Input
                      value={testData.total_brl}
                      onChange={(e) => updateTestData('total_brl', e.target.value)}
                      placeholder="890.00"
                    />
                  </div>
                </div>

                <div className="flex gap-3 pt-4">
                  <Button
                    onClick={() => sendTestEmail('both')}
                    disabled={loading}
                    size="lg"
                    className="flex-1"
                  >
                    {loading ? '⏳ Enviando...' : '📬 Enviar Ambos os E-mails'}
                  </Button>
                  <Button
                    onClick={() => sendTestEmail('admin')}
                    disabled={loading}
                    variant="outline"
                  >
                    Apenas Admin
                  </Button>
                  <Button
                    onClick={() => sendTestEmail('customer')}
                    disabled={loading}
                    variant="outline"
                  >
                    Apenas Cliente
                  </Button>
                </div>
              </TabsContent>

              <TabsContent value="preview-admin">
                <div className="space-y-4">
                  <div className="bg-muted/30 p-4 rounded-lg">
                    <h3 className="font-semibold mb-2">📧 Preview: E-mail para o Hotel (Admin)</h3>
                    <p className="text-sm text-muted-foreground mb-4">
                      Este e-mail será enviado para: <strong>{testData.to_admin}</strong>
                    </p>
                  </div>
                  <div className="border rounded-lg overflow-hidden bg-white">
                    <iframe
                      srcDoc={getAdminEmailTemplate(testData)}
                      className="w-full h-[600px]"
                      title="Preview Admin Email"
                    />
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="preview-customer">
                <div className="space-y-4">
                  <div className="bg-muted/30 p-4 rounded-lg">
                    <h3 className="font-semibold mb-2">✉️ Preview: E-mail para o Cliente</h3>
                    <p className="text-sm text-muted-foreground mb-4">
                      Este e-mail será enviado para: <strong>{testData.to_customer}</strong>
                    </p>
                  </div>
                  <div className="border rounded-lg overflow-hidden bg-white">
                    <iframe
                      srcDoc={getCustomerEmailTemplate(testData)}
                      className="w-full h-[600px]"
                      title="Preview Customer Email"
                    />
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="results">
                <div className="space-y-6">
                  <div>
                    <h3 className="font-semibold mb-3">📬 Resultado do notify-reservation</h3>
                    {result ? (
                      <div className={`p-4 rounded-lg ${result.ok ? 'bg-green-500/10 border border-green-500/20' : 'bg-red-500/10 border border-red-500/20'}`}>
                        <div className="flex items-center gap-2 mb-2">
                          <span className={`text-2xl ${result.ok ? 'text-green-600' : 'text-red-600'}`}>
                            {result.ok ? '✅' : '❌'}
                          </span>
                          <span className="font-semibold">
                            Status: {result.status} {result.ok ? '(Sucesso)' : '(Erro)'}
                          </span>
                        </div>
                        <pre className="text-xs bg-black/5 p-3 rounded overflow-auto">
                          {JSON.stringify(result.data, null, 2)}
                        </pre>
                      </div>
                    ) : (
                      <div className="text-muted-foreground text-sm p-4 bg-muted/20 rounded-lg">
                        Nenhum resultado ainda. Clique em "Enviar E-mails" na aba Configuração.
                      </div>
                    )}
                  </div>

                  <div>
                    <h3 className="font-semibold mb-3">⚙️ Resultado do process-notifications</h3>
                    {processResult ? (
                      <div className={`p-4 rounded-lg ${processResult.ok ? 'bg-blue-500/10 border border-blue-500/20' : 'bg-red-500/10 border border-red-500/20'}`}>
                        <div className="flex items-center gap-2 mb-2">
                          <span className={`text-2xl ${processResult.ok ? 'text-blue-600' : 'text-red-600'}`}>
                            {processResult.ok ? '✅' : '❌'}
                          </span>
                          <span className="font-semibold">
                            Status: {processResult.status} {processResult.ok ? '(Processado)' : '(Erro)'}
                          </span>
                        </div>
                        <pre className="text-xs bg-black/5 p-3 rounded overflow-auto">
                          {JSON.stringify(processResult.data, null, 2)}
                        </pre>
                      </div>
                    ) : (
                      <div className="text-muted-foreground text-sm p-4 bg-muted/20 rounded-lg">
                        Aguardando processamento...
                      </div>
                    )}
                  </div>

                  <div className="bg-blue-500/10 border border-blue-500/20 p-4 rounded-lg">
                    <h4 className="font-semibold text-blue-900 dark:text-blue-100 mb-2">💡 Dica</h4>
                    <p className="text-sm text-blue-800 dark:text-blue-200">
                      Verifique sua caixa de entrada nos e-mails configurados acima. 
                      Os e-mails podem levar alguns segundos para chegar.
                    </p>
                  </div>
                </div>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default TestNotify;
