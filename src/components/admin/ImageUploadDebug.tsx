import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { defaultIntegrations } from '@/config/integrations';

type GalleryItem = { name: string; url: string; provider: 'supabase' | 'imagekit' };

export const ImageUploadDebug = () => {
  const [files, setFiles] = useState<FileList | null>(null);
  const [uploading, setUploading] = useState(false);
  const [debugInfo, setDebugInfo] = useState<string>('');
  const [gallery, setGallery] = useState<GalleryItem[]>([]);
  const { toast } = useToast();

  const testImageKitAuth = async () => {
    try {
      setDebugInfo('Testando autenticação ImageKit...\n');
      const authEndpoint = defaultIntegrations.imagekit.authEndpoint;
      
      setDebugInfo(prev => prev + `URL de auth: ${authEndpoint}\n`);
      
      const response = await fetch(authEndpoint);
      const authData = await response.json();
      
      setDebugInfo(prev => prev + `Resposta: ${JSON.stringify(authData, null, 2)}\n`);
      
      if (response.ok) {
        toast({ title: 'ImageKit Auth OK', description: 'Autenticação funcionando!' });
      } else {
        toast({ title: 'Erro na auth', description: authData.error || 'Erro desconhecido', variant: 'destructive' });
      }
    } catch (error: any) {
      setDebugInfo(prev => prev + `Erro: ${error.message}\n`);
      toast({ title: 'Erro', description: error.message, variant: 'destructive' });
    }
  };

  const testImageKitList = async () => {
    try {
      setDebugInfo('Testando listagem ImageKit...\n');
      const listEndpoint = defaultIntegrations.imagekit.listEndpoint;
      
      setDebugInfo(prev => prev + `URL de listagem: ${listEndpoint}?folder=/gallery&limit=24\n`);
      
      const response = await fetch(`${listEndpoint}?folder=/gallery&limit=24`);
      const listData = await response.json();
      
      setDebugInfo(prev => prev + `Resposta: ${JSON.stringify(listData, null, 2)}\n`);
      
      if (response.ok) {
        toast({ title: 'ImageKit List OK', description: `${listData.items?.length || 0} imagens encontradas` });
        if (listData.items) {
          const ikItems = listData.items.map((item: any) => ({
            name: item.name,
            url: item.url,
            provider: 'imagekit' as const
          }));
          setGallery(prev => [...ikItems, ...prev.filter(g => g.provider !== 'imagekit')]);
        }
      } else {
        toast({ title: 'Erro na listagem', description: listData.error || 'Erro desconhecido', variant: 'destructive' });
      }
    } catch (error: any) {
      setDebugInfo(prev => prev + `Erro: ${error.message}\n`);
      toast({ title: 'Erro', description: error.message, variant: 'destructive' });
    }
  };

  const uploadToImageKit = async () => {
    if (!files || files.length === 0) {
      toast({ title: 'Erro', description: 'Selecione arquivos primeiro', variant: 'destructive' });
      return;
    }

    setUploading(true);
    try {
      setDebugInfo('Iniciando upload para ImageKit...\n');
      
      // Get auth
      const authEndpoint = defaultIntegrations.imagekit.authEndpoint;
      const authResponse = await fetch(authEndpoint);
      if (!authResponse.ok) throw new Error('Falha na autenticação');
      
      const { signature, token, expire } = await authResponse.json();
      setDebugInfo(prev => prev + `Auth obtida: token=${token.substring(0, 10)}...\n`);
      
      // Upload each file
      for (const file of Array.from(files)) {
        const fileName = `${Date.now()}-${file.name}`;
        const form = new FormData();
        form.append('file', file);
        form.append('fileName', fileName);
        form.append('publicKey', defaultIntegrations.imagekit.publicKey);
        form.append('signature', signature);
        form.append('expire', String(expire));
        form.append('token', token);
        form.append('folder', '/gallery');

        setDebugInfo(prev => prev + `Uploading ${fileName}...\n`);
        
        const uploadResponse = await fetch('https://upload.imagekit.io/api/v1/files/upload', {
          method: 'POST',
          body: form
        });
        
        if (!uploadResponse.ok) {
          const errorText = await uploadResponse.text();
          throw new Error(`Upload falhou: ${uploadResponse.status} - ${errorText}`);
        }
        
        const result = await uploadResponse.json();
        setDebugInfo(prev => prev + `Upload sucesso: ${result.url}\n`);
        
        setGallery(prev => [{
          name: result.name || fileName,
          url: result.url,
          provider: 'imagekit'
        }, ...prev]);
      }
      
      toast({ title: 'Upload concluído', description: 'Imagens enviadas para ImageKit!' });
      setFiles(null);
      
    } catch (error: any) {
      setDebugInfo(prev => prev + `Erro no upload: ${error.message}\n`);
      toast({ title: 'Erro no upload', description: error.message, variant: 'destructive' });
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Debug ImageKit</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <Button onClick={testImageKitAuth} variant="outline">
              Testar Auth
            </Button>
            <Button onClick={testImageKitList} variant="outline">
              Testar Listagem
            </Button>
          </div>
          
          <div>
            <Input 
              type="file" 
              multiple 
              accept="image/*" 
              onChange={(e) => setFiles(e.target.files)} 
            />
            <Button 
              onClick={uploadToImageKit} 
              disabled={uploading || !files} 
              className="mt-2"
            >
              {uploading ? 'Enviando...' : 'Upload ImageKit'}
            </Button>
          </div>
          
          <div className="bg-muted p-3 rounded text-sm font-mono whitespace-pre-wrap max-h-60 overflow-y-auto">
            {debugInfo || 'Logs aparecerão aqui...'}
          </div>
        </CardContent>
      </Card>

      {gallery.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Galeria ({gallery.length} imagens)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {gallery.map((item, index) => (
                <div key={index} className="space-y-1">
                  <img 
                    src={item.url} 
                    alt={item.name} 
                    className="w-full h-24 object-cover rounded"
                  />
                  <p className="text-xs text-muted-foreground truncate">
                    {item.provider}: {item.name}
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};