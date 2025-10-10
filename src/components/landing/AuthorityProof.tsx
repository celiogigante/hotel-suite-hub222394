export default function AuthorityProof() {
  return (
    <section className="py-16 sm:py-24 bg-primary/10">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid lg:grid-cols-2 gap-10 items-start">
          <div>
            <h3 className="text-2xl md:text-3xl font-bold">Quem está por trás</h3>
            <p className="mt-3 text-muted-foreground">
              Sou especialista em tecnologia e hotelaria digital. Ajudo hotéis e pousadas a aumentarem reservas diretas todos os meses
              com sites e sistemas integrados. Já trabalhei em soluções usadas por redes de pousadas no Brasil inteiro.
              Meu foco é simples: entregar um site que traz hóspedes, não só visitas.
            </p>
          </div>
          <div className="grid gap-4">
            <blockquote className="rounded-xl border bg-card p-6 shadow-sm">
              <p className="text-sm">“Em menos de 15 dias, começamos a receber reservas direto no WhatsApp. Paramos de depender do Booking.”</p>
              <footer className="mt-3 text-xs text-muted-foreground">— Pousada Recanto da Serra • Gramado/RS</footer>
            </blockquote>
            <blockquote className="rounded-xl border bg-card p-6 shadow-sm">
              <p className="text-sm">“O site ficou incrível. Recebo reservas até da Argentina!”</p>
              <footer className="mt-3 text-xs text-muted-foreground">— Hotel Vista Azul • Foz do Iguaçu/PR</footer>
            </blockquote>
          </div>
        </div>
      </div>
    </section>
  );
}
