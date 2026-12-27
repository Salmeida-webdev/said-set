import Image from "next/image";
import Link from "next/link";
import { ArrowDown, ArrowRight, ArrowUpRight, CalendarDays, CheckCheck, ClipboardList, FileText, Layers3, ListChecks, ShieldCheck, Sparkles } from "lucide-react";

const steps = [
  { number: "01", title: "Prepare a reunião", text: "Reúna objetivo, participantes e pauta com responsáveis e tempo previsto.", icon: CalendarDays, tone: "blue" },
  { number: "02", title: "Revise as decisões", text: "Organize as notas, confira sugestões e registre a confirmação de cada decisão.", icon: FileText, tone: "lime" },
  { number: "03", title: "Acompanhe as ações", text: "Vincule tarefas ao projeto, defina prazos e exporte o plano de ação.", icon: ListChecks, tone: "brick" },
];

export default function LandingPage() {
  return <div className="marketing">
    <header className="marketing-header">
      <div className="marketing-nav marketing-container">
        <Link href="/" className="marketing-brand" aria-label="Said & Set, início">
          <Image src="/media/said-set-logo-transparent.png" alt="" width={1170} height={714} priority sizes="95px"/>
          <span>Workspace de projetos</span>
        </Link>
        <nav className="marketing-links" aria-label="Navegação da página">
          <a href="#fluxo">O fluxo</a><a href="#recursos">Recursos</a>
        </nav>
        <Link href="/login" className="marketing-login">Fazer login <ArrowUpRight size={17}/></Link>
      </div>
    </header>
    <main>
      <section className="marketing-hero marketing-container">
        <div className="marketing-hero-copy">
          <span className="marketing-kicker"><i/> REUNIÕES · DECISÕES · AÇÕES</span>
          <h1>Reuniões que<br/><em>movem projetos.</em></h1>
          <p>Transforme pautas e anotações em decisões claras, com responsáveis, prazos e acompanhamento em um só espaço.</p>
          <div className="marketing-cta">
            <Link href="/login" className="marketing-primary">Acessar workspace <ArrowUpRight size={19}/></Link>
            <a href="#fluxo" className="marketing-secondary">Conhecer o fluxo <ArrowDown size={16}/></a>
          </div>
          <div className="marketing-proof"><ShieldCheck size={18}/><span>Decisões revisadas por pessoas</span><b/><span>Projetos rastreáveis</span></div>
        </div>
        <div className="marketing-visual">
          <Image src="/media/meeting-direction.webp" alt="Equipe reunida para revisar a direção de um projeto" fill priority sizes="(max-width: 800px) 100vw, 48vw" className="marketing-hero-image"/>
          <div className="marketing-image-shade"/>
          <div className="marketing-image-tag"><span/><span>ESPAÇO DE TRABALHO</span></div>
          <div className="marketing-image-caption"><span className="marketing-caption-icon"><Layers3 size={23}/></span><div><small>SAID & SET</small><strong>Da conversa à entrega.</strong></div></div>
        </div>
      </section>
      <section id="fluxo" className="marketing-flow">
        <div className="marketing-container">
          <div className="marketing-section-head"><div><span className="marketing-label">O FLUXO</span><h2>Um caminho claro para cada reunião.</h2></div><p>Três etapas conectadas, do preparo ao acompanhamento.</p></div>
          <div className="marketing-steps">{steps.map(({number,title,text,icon:Icon,tone})=><article key={number} className={`marketing-step step-${tone}`}>
            <div className="marketing-step-top"><span><Icon size={25}/></span><b>{number}</b></div>
            <h3>{title}</h3><p>{text}</p>
          </article>)}</div>
        </div>
      </section>
      <section id="recursos" className="marketing-resources marketing-container">
        <div><span className="marketing-label">RECURSOS DO WORKSPACE</span><h2>Contexto e responsabilidade conectados.</h2><p>Consulte reuniões, acompanhe pendências e prepare atas para compartilhar com controle sobre as notas internas.</p><Link href="/login" className="marketing-resource-link">Entrar no workspace <ArrowRight size={17}/></Link></div>
        <div className="marketing-resource-grid">
          <div><ClipboardList size={23}/><strong>Pautas e modelos</strong><span>Prepare encontros reutilizáveis.</span></div>
          <div><CheckCheck size={23}/><strong>Decisões revisáveis</strong><span>Registre status e alterações.</span></div>
          <div><Sparkles size={23}/><strong>Organização assistida</strong><span>Revise sugestões antes de salvar.</span></div>
          <div><ListChecks size={23}/><strong>Exportação de ações</strong><span>Baixe os dados em CSV ou JSON.</span></div>
        </div>
      </section>
    </main>
    <footer className="marketing-footer"><div className="marketing-container"><span>Said & Set · Ambiente demonstrativo com dados fictícios</span><span>Desenvolvido por <strong>LMX Soluções Digitais/Segundo Almeida</strong></span></div></footer>
  </div>;
}
