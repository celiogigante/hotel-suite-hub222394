import { useEffect, useMemo, useState } from 'react';
import { Star, Eye, EyeOff } from 'lucide-react';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useHotel } from '@/hooks/useHotel';
import { useAuth } from '@/hooks/useAuth';
import functionsApi, { type Review } from '@/lib/functionsApi';
import RoomShop from '@/components/client/RoomShop';

const Account = () => {
  const { toast } = useToast();
  const { hotelId } = useHotel();
  const { isAdmin } = useAuth();

  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [userId, setUserId] = useState('');

  const [loadingProfile, setLoadingProfile] = useState(false);
  const [loadingPwd, setLoadingPwd] = useState(false);

  const passwordStrength = (pwd: string) => {
    let score = 0;
    if (pwd.length >= 8) score++;
    if (/[A-Z]/.test(pwd)) score++;
    if (/[a-z]/.test(pwd)) score++;
    if (/[0-9]/.test(pwd)) score++;
    if (/[^A-Za-z0-9]/.test(pwd)) score++;
    return Math.min(score, 5);
  };

  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewDialogOpen, setReviewDialogOpen] = useState(false);
  const [savingReview, setSavingReview] = useState(false);
  const [reviewRating, setReviewRating] = useState<number>(5);
  const [reviewComment, setReviewComment] = useState('');
  const [review, setReview] = useState<Review | null>(null);

  const reviewPromptKey = useMemo(() => {
    if (!hotelId || !userId) return null;
    return `review_prompt:${hotelId}:${userId}`;
  }, [hotelId, userId]);

  const persistReviewPromptState = (state: 'prompted' | 'opened' | 'dismissed') => {
    if (!reviewPromptKey || typeof window === 'undefined') return;
    try {
      localStorage.setItem(reviewPromptKey, state);
    } catch {}
  };

  useEffect(() => {
    let mounted = true;
    supabase.auth.getUser().then(({ data }) => {
      if (!mounted) return;
      const user = data.user;
      setEmail(user?.email || '');
      setFullName((user?.user_metadata as any)?.full_name || '');
      setUserId(user?.id || '');
    });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!hotelId || !userId) return;
    let active = true;
    setReviewLoading(true);
    (async () => {
      try {
        const res = await functionsApi.getReviews({ hotel_id: hotelId, user_id: userId });
        const data = Array.isArray(res?.data)
          ? (res.data as Review[])
          : Array.isArray(res)
            ? (res as Review[])
            : [];
        const current = data.length > 0 ? data[0] : null;
        if (active) {
          setReview(current);
          if (current) {
            setReviewRating(current.rating || 5);
            setReviewComment(current.comment || '');
          }
        }
      } catch (error: any) {
        console.warn('Failed to load review', error);
        if (active) setReview(null);
      } finally {
        if (active) setReviewLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [hotelId, userId]);

  useEffect(() => {
    if (!reviewPromptKey || reviewLoading || reviewDialogOpen || review) return;
    if (typeof window === 'undefined') return;
    try {
      const status = localStorage.getItem(reviewPromptKey);
      if (status !== 'dismissed') {
        setReviewDialogOpen(true);
        persistReviewPromptState('prompted');
      }
    } catch {}
  }, [reviewPromptKey, reviewLoading, reviewDialogOpen, review]);

  const reviewStatus = useMemo(() => {
    if (!review) return null;
    const map: Record<Review['status'], { label: string; variant: 'default' | 'secondary' | 'outline' | 'destructive' }> = {
      pending: { label: 'Aguardando aprovação', variant: 'secondary' },
      approved: { label: 'Publicada', variant: 'default' },
      rejected: { label: 'Rejeitada', variant: 'destructive' },
    };
    return map[review.status];
  }, [review]);

  const canEditReview = useMemo(() => {
    if (!review) return true;
    return review.status !== 'approved';
  }, [review]);

  const openReviewDialog = () => {
    setReviewRating(review?.rating || 5);
    setReviewComment(review?.comment || '');
    setReviewDialogOpen(true);
    persistReviewPromptState('opened');
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoadingProfile(true);
    try {
      const { error } = await supabase.auth.updateUser({ data: { full_name: fullName } });
      if (error) throw error;
      toast({ title: 'Atualizado', description: 'Seu perfil foi atualizado.' });
    } catch (err: any) {
      toast({ title: 'Erro', description: err.message, variant: 'destructive' });
    } finally {
      setLoadingProfile(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPassword.trim() || !newPassword.trim() || !confirmPassword.trim()) {
      toast({ title: 'Preencha todos os campos', variant: 'destructive' });
      return;
    }
    if (newPassword !== confirmPassword) {
      toast({ title: 'Confirmação não confere', description: 'A nova senha e a confirmação precisam ser iguais.', variant: 'destructive' });
      return;
    }
    const strength = passwordStrength(newPassword);
    if (strength < 3 || newPassword.length < 8) {
      toast({ title: 'Senha fraca', description: 'Use no mínimo 8 caracteres com maiúsculas, minúsculas e números.', variant: 'destructive' });
      return;
    }
    setLoadingPwd(true);
    try {
      if (!email) throw new Error('Usuário sem e-mail.');
      const login = await supabase.auth.signInWithPassword({ email, password: currentPassword });
      if (login.error) throw new Error('Senha atual incorreta.');
      const upd = await supabase.auth.updateUser({ password: newPassword });
      if (upd.error) throw upd.error;
      await supabase.auth.signInWithPassword({ email, password: newPassword }).catch(() => {});
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      toast({ title: 'Senha atualizada', description: 'Sua senha foi alterada com sucesso.' });
    } catch (err: any) {
      toast({ title: 'Erro', description: err.message || String(err), variant: 'destructive' });
    } finally {
      setLoadingPwd(false);
    }
  };

  const handleSendReset = async () => {
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/login` });
      if (error) throw error;
      toast({ title: 'E-mail enviado', description: 'Verifique sua caixa de entrada.' });
    } catch (err: any) {
      toast({ title: 'Erro', description: err.message, variant: 'destructive' });
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hotelId || !userId) {
      toast({ title: 'Operação indisponível', description: 'Não foi possível identificar o hotel ou o usuário.', variant: 'destructive' });
      return;
    }
    if (reviewRating < 1 || reviewRating > 5) {
      toast({ title: 'Avaliação inválida', description: 'Escolha uma nota entre 1 e 5 estrelas.', variant: 'destructive' });
      return;
    }

    setSavingReview(true);
    try {
      const payloadComment = reviewComment.trim();
      const response = review
        ? await functionsApi.updateReview({ id: review.id, rating: reviewRating, comment: payloadComment })
        : await functionsApi.createReview({ hotel_id: hotelId, user_id: userId, rating: reviewRating, comment: payloadComment });

      if (!response || !response.data) {
        throw new Error('Não foi possível salvar a avaliação.');
      }

      const nextReview = response.data as Review;
      setReview(nextReview);
      setReviewDialogOpen(false);
      persistReviewPromptState('dismissed');

      toast({
        title: review ? 'Avaliação atualizada' : 'Avaliação enviada',
        description:
          nextReview.status === 'approved'
            ? 'Sua avaliação foi publicada e já está visível na página.'
            : 'Obrigado por avaliar! Vamos revisar em breve.',
      });
    } catch (err: any) {
      const message = err?.message || 'Erro ao salvar avaliação.';
      toast({ title: 'Erro', description: message, variant: 'destructive' });
    } finally {
      setSavingReview(false);
    }
  };

  const handleReviewDialogOpenChange = (open: boolean) => {
    setReviewDialogOpen(open);
    if (!open) {
      persistReviewPromptState('dismissed');
    }
  };

  // Shop visibility based on active reservation (check-in)
  const [hasActiveReservation, setHasActiveReservation] = useState<boolean>(false);
  const todayStr = useMemo(() => new Date().toISOString().slice(0,10), []);
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        if (!hotelId || !email) { if (active) setHasActiveReservation(false); return; }
        const { data: cust } = await (supabase as any)
          .from('customers')
          .select('id')
          .eq('hotel_id', hotelId)
          .eq('email', email)
          .maybeSingle();
        const cId = cust?.id || null;
        if (!cId) { if (active) setHasActiveReservation(false); return; }
        const { data: res } = await (supabase as any)
          .from('reservations')
          .select('id')
          .eq('hotel_id', hotelId)
          .eq('customer_id', cId)
          .in('status', ['confirmed','paid'])
          .lte('check_in', todayStr)
          .gte('check_out', todayStr)
          .limit(1);
        const r = Array.isArray(res) && res.length > 0;
        if (active) setHasActiveReservation(r);
      } catch {
        if (active) setHasActiveReservation(false);
      }
    })();
    return () => { active = false; };
  }, [hotelId, email, todayStr]);

  return (
    <div className="min-h-screen p-6">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex justify-end">
          <Button variant="ghost" size="sm" onClick={() => { window.location.href = '/landingpage'; }}>
            Voltar para Landing Page
          </Button>
        </div>
        <h1 className="text-3xl font-bold">Minha Conta</h1>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Perfil</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleUpdateProfile} className="space-y-4">
                <div>
                  <Label>E-mail</Label>
                  <Input value={email} disabled />
                </div>
                <div>
                  <Label>Nome completo</Label>
                  <Input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Seu nome" />
                </div>
                <Button type="submit" disabled={loadingProfile}>
                  {loadingProfile ? 'Salvando…' : 'Salvar'}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Alterar senha</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleUpdatePassword} className="space-y-4">
                <div className="grid gap-3 md:grid-cols-2">
                  <div>
                    <Label>Senha atual</Label>
                    <div className="flex gap-2">
                      <Input type={showCurrent ? 'text' : 'password'} value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required />
                      <Button type="button" variant="outline" onClick={() => setShowCurrent((v) => !v)}>{showCurrent ? <EyeOff className="w-4 h-4"/> : <Eye className="w-4 h-4"/>}</Button>
                    </div>
                  </div>
                  <div>
                    <Label>Nova senha</Label>
                    <div className="flex gap-2">
                      <Input type={showNew ? 'text' : 'password'} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required />
                      <Button type="button" variant="outline" onClick={() => setShowNew((v) => !v)}>{showNew ? <EyeOff className="w-4 h-4"/> : <Eye className="w-4 h-4"/>}</Button>
                    </div>
                  </div>
                  <div className="md:col-span-2">
                    <Label>Confirmar nova senha</Label>
                    <div className="flex gap-2">
                      <Input type={showConfirm ? 'text' : 'password'} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required />
                      <Button type="button" variant="outline" onClick={() => setShowConfirm((v) => !v)}>{showConfirm ? <EyeOff className="w-4 h-4"/> : <Eye className="w-4 h-4"/>}</Button>
                    </div>
                  </div>
                </div>

                <div className="text-xs text-muted-foreground">
                  Requisitos: mínimo 8 caracteres, incluir maiúsculas, minúsculas e números.
                </div>

                <div className="flex gap-2">
                  <Button type="submit" disabled={loadingPwd}>
                    {loadingPwd ? 'Alterando…' : 'Alterar senha'}
                  </Button>
                  <Button type="button" variant="outline" onClick={handleSendReset}>
                    Enviar e-mail de redefinição
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Avaliação da estadia</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {reviewLoading ? (
              <p className="text-sm text-muted-foreground">Carregando sua avaliação…</p>
            ) : review ? (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1 text-yellow-400">
                    {Array.from({ length: 5 }).map((_, index) => (
                      <Star
                        key={index}
                        className={index < (review.rating || 0) ? 'w-4 h-4 fill-yellow-400 text-yellow-400' : 'w-4 h-4'}
                      />
                    ))}
                  </div>
                  {reviewStatus && <Badge variant={reviewStatus.variant}>{reviewStatus.label}</Badge>}
                </div>
                <p className="text-sm text-foreground whitespace-pre-line">
                  {review.comment && review.comment.length > 0 ? review.comment : 'Sem comentário adicional.'}
                </p>
                <div className="text-xs text-muted-foreground">
                  Enviada em {review.created_at ? new Date(review.created_at).toLocaleDateString('pt-BR') : 'recente'}
                </div>
                <Button onClick={openReviewDialog} disabled={!canEditReview}>
                  {canEditReview ? 'Editar avaliação' : 'Avaliação aprovada'}
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">
                  Ainda não recebemos sua avaliação. Compartilhe como foi sua experi��ncia conosco.
                </p>
                <Button onClick={openReviewDialog} disabled={!hotelId || !userId}>
                  Avaliar estadia
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Sessão</CardTitle>
          </CardHeader>
          <CardContent className="flex justify-between items-center">
            <div>
              <p className="text-sm text-muted-foreground">Conectado como</p>
              <p className="font-medium">{email}</p>
            </div>
            <Button onClick={() => supabase.auth.signOut()}>Sair</Button>
          </CardContent>
        </Card>

        {hotelId && (hasActiveReservation || isAdmin) && (
          <RoomShop hotelId={hotelId} allowBrowseWithoutCheckin={isAdmin} />
        )}
      </div>

      <Dialog open={reviewDialogOpen} onOpenChange={handleReviewDialogOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{review ? 'Atualizar avaliação' : 'Enviar avaliação'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmitReview} className="space-y-6">
            <div className="space-y-2">
              <Label>Nota</Label>
              <div className="flex items-center gap-2">
                {Array.from({ length: 5 }).map((_, index) => {
                  const level = index + 1;
                  const active = level <= reviewRating;
                  return (
                    <button
                      key={level}
                      type="button"
                      onClick={() => setReviewRating(level)}
                      className={`p-2 rounded-full border ${active ? 'border-primary text-primary' : 'border-border text-muted-foreground'} hover:border-primary hover:text-primary transition-colors`}
                      aria-label={`${level} estrela${level > 1 ? 's' : ''}`}
                    >
                      <Star className={active ? 'w-5 h-5 fill-primary text-primary' : 'w-5 h-5'} />
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="space-y-2">
              <Label>Comentário</Label>
              <Textarea
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="Conte-nos como foi sua experiência"
                rows={5}
                maxLength={2000}
              />
              <p className="text-xs text-muted-foreground text-right">{reviewComment.length}/2000</p>
            </div>
            <DialogFooter className="flex items-center justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => handleReviewDialogOpenChange(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={savingReview}>
                {savingReview ? 'Enviando…' : review ? 'Atualizar' : 'Enviar'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Account;
