"use client";

import {
  ArrowDownToLine, ArrowLeft, ArrowUpRight, CalendarDays, Check, CheckCheck, CheckCircle2,
  ChevronRight, CircleAlert, Clock3, FileText, Filter,
  LayoutDashboard, ListChecks, LockKeyhole, Menu, MessageSquareText, MoreHorizontal,
  Plus, Search, Settings2, Sparkles, Users, X,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";

type Project = { id:string; name:string; color:string; phase:string };
type Person = { id:string; name:string; role:string; avatar:string; color:string };
type Meeting = { id:string; title:string; date:string; start_time:string; end_time:string; project_id:string; objective:string; facilitator_id:string; notes:string; internal_notes:string; summary:string; status:string };
type Agenda = { id:string; meeting_id:string; title:string; presenter_id:string|null; minutes:number; position:number; status:string };
type Decision = { id:string; meeting_id:string; title:string; detail:string; status:string; updated_by:string; updated_at:string };
type Action = { id:string; meeting_id:string; title:string; description:string; project_id:string; agenda_item_id:string|null; assignee_id:string|null; due_date:string; priority:string; status:string };
type History = { id:string; meeting_id:string; entity_type:string; entity_id:string; action:string; detail:string; actor:string; created_at:string };
type Data = { projects:Project[]; people:Person[]; meetings:Meeting[]; participants:{meeting_id:string;person_id:string}[]; agenda:Agenda[]; decisions:Decision[]; actions:Action[]; history:History[] };
type View = "overview" | "meetings" | "actions" | "templates" | "detail";
type Template = { id:string; title:string; subtitle:string; icon:string; color:string; topics:string[]; objective:string };

const templates:Template[] = [
  { id:"status", title:"Reunião de status", subtitle:"Ritmo, riscos e próximos passos", icon:"◷", color:"blue", topics:["Avanços desde o último encontro","Bloqueios e riscos","Próximos passos e responsáveis"], objective:"Alinhar o andamento do projeto, remover bloqueios e confirmar responsabilidades." },
  { id:"planning", title:"Planejamento", subtitle:"Prioridades e capacidade do time", icon:"✳", color:"lime", topics:["Objetivos do ciclo","Prioridades e capacidade","Critérios de sucesso"], objective:"Definir prioridades, capacidade e resultados esperados para o próximo ciclo." },
  { id:"retro", title:"Retrospectiva", subtitle:"Aprendizados que viram melhoria", icon:"↗", color:"coral", topics:["O que funcionou","O que pode melhorar","Experimento para o próximo ciclo"], objective:"Registrar aprendizados e escolher uma melhoria concreta para testar." },
  { id:"client", title:"Alinhamento com cliente", subtitle:"Expectativas e decisões compartilhadas", icon:"◌", color:"ink", topics:["Objetivo e contexto","Pontos de validação","Decisões e próximos passos"], objective:"Confirmar entendimento, expectativas e encaminhamentos com as pessoas envolvidas." },
];
const imageByMeeting:Record<string,string> = { "meet-identity":"/media/meeting-direction.webp", "meet-portal":"/media/meeting-workshop.webp", "meet-ops":"/media/meeting-whiteboard.webp", "meet-retro":"/media/meeting-planning.webp" };
const statusLabels:Record<string,string> = { confirmed:"Confirmada", pending:"Pendente", revised:"Revisada", open:"Aberta", done:"Concluída" };
const readJson = <T,>(response:Response) => response.json() as Promise<T>;
type ApiReply = { error?:string; id?:string; session?:{role:string}|null };

const initial:Data = { projects:[], people:[], meetings:[], participants:[], agenda:[], decisions:[], actions:[], history:[] };
const initials = (name:string) => name.split(" ").filter(Boolean).slice(0,2).map(part=>part[0]).join("").toUpperCase();
const formatDate = (value:string, options:Intl.DateTimeFormatOptions = { day:"2-digit", month:"short" }) => value ? new Date(`${value}T12:00:00`).toLocaleDateString("pt-BR", options).replace(" de "," ") : "Sem data";
const relativeToday = () => new Date().toISOString().slice(0,10);
const dateAfterDays = (days:number) => { const date=new Date(); date.setDate(date.getDate()+days); return date.toISOString().slice(0,10); };
const dateIsOverdue = (task:Action) => task.status !== "done" && task.due_date < relativeToday();
const labelStatus = (status:string) => statusLabels[status] || status;

async function send(op:string, payload:Record<string,unknown> = {}) {
  const response = await fetch("/api/updates", { method:"POST", headers:{ "Content-Type":"application/json" }, body:JSON.stringify({ op, ...payload }) });
  const result = await readJson<Data & ApiReply>(response);
  if (!response.ok) throw new Error(result.error || "Não foi possível salvar.");
  return result;
}

function Avatar({ person, small=false }:{person?:Person; small?:boolean}) {
  if (!person) return <span className={`avatar avatar-empty ${small?"avatar-sm":""}`}>?</span>;
  return <span className={`avatar ${small?"avatar-sm":""}`} style={{ backgroundColor:person.color }} title={person.name} aria-label={person.name}>{person.avatar ? <Image src={person.avatar} alt="" width={32} height={32} unoptimized /> : initials(person.name)}</span>;
}

function App() {
  const [data,setData]=useState<Data>(initial);
  const [view,setView]=useState<View>("overview");
  const [entered,setEntered]=useState(false);
  const [selectedId,setSelectedId]=useState("");
  const [,setBusy]=useState(true);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [role,setRole]=useState("Ana Costa · Administradora");
  const [query,setQuery]=useState("");
  const [showCreate,setShowCreate]=useState(false);
  const [editingMeeting,setEditingMeeting]=useState<Meeting|undefined>();
  const [templateChoice,setTemplateChoice]=useState<Template|undefined>();
  const [taskFilter,setTaskFilter]=useState("all");
  const [meetingFilter,setMeetingFilter]=useState("all");
  const [meetingPeriod,setMeetingPeriod]=useState("all");
  const [meetingPerson,setMeetingPerson]=useState("all");
  const [mobileNav,setMobileNav]=useState(false);

  const refresh=useCallback(async()=>{
    const response=await fetch("/api/workspace",{cache:"no-store"});
    const result=await readJson<Data & ApiReply>(response);
    if(!response.ok) throw new Error(result.error||"Falha ao carregar o painel.");
    if(!result.meetings?.length){
      const seed=await fetch("/api/seed",{method:"POST"});
      const seeded=await readJson<ApiReply>(seed);
      if(!seed.ok) throw new Error(seeded.error||"Não foi possível carregar os dados iniciais.");
      const reload=await fetch("/api/workspace",{cache:"no-store"});
      const hydrated=await readJson<Data & ApiReply>(reload);
      if(!reload.ok) throw new Error(hydrated.error||"Falha ao carregar os dados iniciais.");
      setData(hydrated);
    } else setData(result);
  },[]);

  useEffect(()=>{let active=true;(async()=>{try{const response=await fetch("/api/session",{cache:"no-store"});if(!response.ok)return;const {session}=await readJson<ApiReply>(response);if(!active||!session)return;const labels:Record<string,string>={admin:"Ana Costa · Administradora",organizer:"Marina Alves · Organizadora",participant:"Rafael Lima · Participante"};setRole(labels[session.role]||labels.admin);await refresh();if(active)setEntered(true);}catch(e){if(active)setError(e instanceof Error?e.message:"Não foi possível restaurar sua sessão.");}finally{if(active)setBusy(false);}})();return()=>{active=false;};},[refresh]);
  useEffect(()=>{ if(!notice) return; const timer=setTimeout(()=>setNotice(""),3200); return ()=>clearTimeout(timer); },[notice]);
  useEffect(()=>{
    const handle=(event:KeyboardEvent)=>{
      if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==="k"){
        const field=document.querySelector<HTMLInputElement>(".search-box input");
        if(field){event.preventDefault();field.focus();}
      }
      if(event.key==="Escape")setMobileNav(false);
    };
    window.addEventListener("keydown",handle);
    return()=>window.removeEventListener("keydown",handle);
  },[]);
  const currentMeeting=data.meetings.find(m=>m.id===selectedId);
  const getProject=(id:string)=>data.projects.find(p=>p.id===id);
  const getPerson=(id:string|null|undefined)=>data.people.find(p=>p.id===id);
  const meetingsByQuery=data.meetings.filter(m=>{
    const project=getProject(m.project_id)?.name||"";
    const peopleForMeeting=data.participants.filter(p=>p.meeting_id===m.id).map(p=>getPerson(p.person_id)?.name||"").join(" ");
    const linkedDecisions=data.decisions.filter(d=>d.meeting_id===m.id).map(d=>`${d.title} ${d.detail}`).join(" ");
    const linkedActions=data.actions.filter(a=>a.meeting_id===m.id).map(a=>`${a.title} ${getPerson(a.assignee_id)?.name||""}`).join(" ");
    const textMatches=`${m.title} ${project} ${m.objective} ${peopleForMeeting} ${linkedDecisions} ${linkedActions}`.toLowerCase().includes(query.toLowerCase());
    const personMatches=meetingPerson==="all"||data.participants.some(p=>p.meeting_id===m.id&&p.person_id===meetingPerson);
    const today=relativeToday();
    const dateMatches=meetingPeriod==="all"||(meetingPeriod==="upcoming"&&m.date>=today)||(meetingPeriod==="past"&&m.date<today)||(meetingPeriod==="month"&&m.date.slice(0,7)===today.slice(0,7));
    return textMatches&&personMatches&&dateMatches;
  });
  const visibleMeetings=meetingsByQuery.filter(m=>meetingFilter==="all"||m.project_id===meetingFilter);
  const visibleActions=data.actions.filter(a=>{
    const search=`${a.title} ${a.description} ${getProject(a.project_id)?.name||""} ${getPerson(a.assignee_id)?.name||""}`.toLowerCase().includes(query.toLowerCase());
    if(!search) return false;
    if(taskFilter==="open") return a.status!=="done";
    if(taskFilter==="done") return a.status==="done";
    if(taskFilter==="overdue") return dateIsOverdue(a);
    if(taskFilter==="unassigned") return !a.assignee_id&&a.status!=="done";
    return true;
  });
  const openTasks=data.actions.filter(a=>a.status!=="done").length;
  const overdueTasks=data.actions.filter(dateIsOverdue).length;
  const noOwner=data.actions.filter(a=>!a.assignee_id&&a.status!=="done").length;
  const completedTasks=data.actions.filter(a=>a.status==="done").length;
  const progressPercent=data.actions.length?Math.round(completedTasks/data.actions.length*100):0;
  const pendingDecisions=data.decisions.filter(d=>d.status==="pending").length;
  const nextMeeting=[...data.meetings].filter(m=>m.status!=="completed").sort((a,b)=>`${a.date}${a.start_time}`.localeCompare(`${b.date}${b.start_time}`))[0];
  const actor=role.split(" · ")[0];
  const readOnly=role.includes("Participante");

  const run=async(fn:()=>Promise<void>)=>{ setError(""); try{await fn();}catch(e){setError(e instanceof Error?e.message:"Não foi possível concluir a ação.");} };
  const saveAndRefresh=async(op:string,payload:Record<string,unknown>,message:string)=>{try{await send(op,payload);await refresh();setNotice(message);}catch(e){setError(e instanceof Error?e.message:"Não foi possível salvar.");throw e;}};
  const roleCode=(value:string)=>value.includes("Organizadora")?"organizer":value.includes("Participante")?"participant":"admin";
  const chooseRole=async(value:string)=>{try{const response=await fetch("/api/session",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({role:roleCode(value)})});const result=await readJson<ApiReply>(response);if(!response.ok)throw new Error(result.error||"Não foi possível trocar de perfil.");setRole(value);await refresh();setNotice(`Perfil alterado para ${value.split(" · ")[0]}.`);}catch(e){setError(e instanceof Error?e.message:"Não foi possível trocar de perfil.");}};
  const signOut=async()=>{await fetch("/api/session",{method:"DELETE"});setData(initial);setEntered(false);setError("");};
  const openMeeting=(id:string)=>{setSelectedId(id);setView("detail");window.scrollTo({top:0,behavior:"smooth"});};
  const changeTask=async(item:Action)=>run(()=>saveAndRefresh("task-status",{id:item.id,status:item.status==="done"?"open":"done"},item.status==="done"?"Ação reaberta.":"Ação concluída."));

  const exportTasks=(format:"csv"|"json")=>{
    const rows=visibleActions.map(task=>({
      id:task.id, tarefa:task.title, descricao:task.description,
      projeto:getProject(task.project_id)?.name||"", assunto:data.agenda.find(a=>a.id===task.agenda_item_id)?.title||"",
      responsavel:getPerson(task.assignee_id)?.name||"Sem responsável", prazo:task.due_date,
      prioridade:task.priority, status:labelStatus(task.status), reuniao:data.meetings.find(m=>m.id===task.meeting_id)?.title||"",
    }));
    const content=format==="json"?JSON.stringify(rows,null,2):[
      ["id","tarefa","descricao","projeto","assunto","responsavel","prazo","prioridade","status","reuniao"].join(","),
      ...rows.map(row=>Object.values(row).map(value=>`"${String(value).replaceAll('"','""')}"`).join(",")),
    ].join("\n");
    const blob=new Blob(["\ufeff",content],{type:format==="json"?"application/json":"text/csv;charset=utf-8"});
    const url=URL.createObjectURL(blob);const link=document.createElement("a");link.href=url;link.download=`said-set-acoes.${format}`;link.click();URL.revokeObjectURL(url);
    setNotice(`${rows.length} ações exportadas em ${format.toUpperCase()}.`);
  };

  // Render the access screen immediately while checking for an existing session.

  if(!entered) return <LoginScreen selectedRole={role} error={error} onEnter={async selected=>{const response=await fetch("/api/session",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({role:roleCode(selected)})});const result=await readJson<ApiReply>(response);if(!response.ok)throw new Error(result.error||"Não foi possível iniciar a sessão.");setRole(selected);await refresh();setError("");setEntered(true);}}/>;

  const navItem=(target:View,label:string,Icon:typeof LayoutDashboard,badge?:number)=> <button className={`nav-item ${view===target?"active":""}`} key={target} onClick={()=>{setView(target);setSelectedId("");setMobileNav(false);}}><Icon size={18}/><span>{label}</span>{badge? <b>{badge}</b>:null}</button>;

  return <div className={`app-shell ${view==="overview"?"overview-shell":""}`}>
    <aside className={`sidebar ${mobileNav?"sidebar-open":""}`}>
      <button className="drawer-close" onClick={()=>setMobileNav(false)} aria-label="Fechar navegação"><X size={19}/></button>
      <div className="brand-block"><div className="brand-plate"><Image className="brand-logo" src="/media/said-set-logo-inverse.png" alt="Said & Set" width={560} height={342} unoptimized/></div><span className="brand-caption">REUNIÕES · DECISÕES · AÇÕES</span></div>
      <div className="workspace-chip"><span className="workspace-dot"/><span>Workspace de projetos</span></div>
      <p className="nav-label">ESPAÇO DE TRABALHO</p>
      <nav className="main-nav" aria-label="Navegação principal">
        {navItem("overview","Visão geral",LayoutDashboard)}
        {navItem("meetings","Reuniões",CalendarDays,data.meetings.length)}
        {navItem("actions","Plano de ação",ListChecks,openTasks)}
        {navItem("templates","Modelos",FileText)}
      </nav>
      <div className="sidebar-focus">
        <div className="focus-icon"><Sparkles size={17}/></div>
        <p>Uma boa reunião<br/><strong>vira movimento.</strong></p>
        <span>Decisões claras. Ações acompanháveis.</span>
        <button disabled={readOnly} onClick={()=>{setEditingMeeting(undefined);setTemplateChoice(templates[0]);setShowCreate(true);}}>Preparar reunião <ArrowUpRight size={14}/></button>
      </div>
      <div className="sidebar-bottom"><span className="sidebar-footnote">Workspace Said & Set</span><button aria-label="Sair do workspace" title="Sair do workspace" onClick={()=>void signOut()}><X size={16}/><span>Sair</span></button></div>
    </aside>

    <main className="main-area">
      <header className="topbar">
        <button className="mobile-menu icon-button" aria-label="Abrir navegação" onClick={()=>setMobileNav(!mobileNav)}><Menu size={20}/></button>
        <div className="breadcrumbs"><span>Workspace</span><ChevronRight size={14}/><strong>{view==="detail"?"Reunião":view==="overview"?"Visão geral":view==="meetings"?"Reuniões":view==="actions"?"Plano de ação":"Modelos"}</strong></div>
        <div className="topbar-right">
          <label className="search-box"><Search size={17}/><input aria-label="Buscar reuniões, projetos ou pessoas" value={query} onChange={e=>{setQuery(e.target.value);if(e.target.value.trim()){setView("meetings");setSelectedId("");}}} placeholder="Buscar reuniões, projetos…"/><kbd>⌘ K</kbd></label>
          <div className="role-picker"><Users size={16}/><select aria-label="Trocar perfil" value={role} onChange={e=>void chooseRole(e.target.value)}><option>Ana Costa · Administradora</option><option>Marina Alves · Organizadora</option><option>Rafael Lima · Participante</option></select></div>
          <button className="profile-avatar" aria-label={`Sair do perfil ${actor}`} title="Sair do workspace" onClick={()=>void signOut()}>{initials(actor)}</button>
        </div>
      </header>

      <div className="page-wrap">
        {error&&<div className="error-banner"><CircleAlert size={18}/><span>{error}</span><button onClick={()=>setError("")} aria-label="Fechar aviso"><X size={16}/></button></div>}
        {view==="overview"&&<>
          <div className="page-heading"><div><span className="eyebrow">{formatDate(relativeToday(),{weekday:"long",day:"2-digit",month:"long"}).toUpperCase()}</span><h1>Reuniões que <em>movem</em> projetos.</h1><p>Decisões bem registradas deixam o próximo passo mais claro.</p></div>{!readOnly&&<button className="primary-button" onClick={()=>{setTemplateChoice(undefined);setShowCreate(true);}}><Plus size={18}/> Nova reunião</button>}</div>
          <div className="metric-grid">
            <MetricCard label="Ações em aberto" value={openTasks} note={`${data.actions.filter(a=>a.status==="done").length} concluídas no total`} icon={<ListChecks size={19}/>} color="blue"/>
            <MetricCard label="Decisões pendentes" value={pendingDecisions} note="Precisam de confirmação" icon={<MessageSquareText size={19}/>} color="lime"/>
            <MetricCard label="Ações atrasadas" value={overdueTasks} note="Revisar prazo ou responsável" icon={<Clock3 size={19}/>} color="coral"/>
            <MetricCard label="Sem responsável" value={noOwner} note="Atribuição ainda necessária" icon={<Users size={19}/>} color="white"/>
          </div>
          <section className="hero-panel">
            <div className="hero-copy"><span className="hero-kicker"><span/> EM PREPARAÇÃO</span><h2>{nextMeeting?.title||"Sua próxima reunião começa aqui."}</h2><p>{nextMeeting?.objective||"Prepare uma pauta clara e transforme a conversa em próximos passos."}</p><div className="hero-meta"><span><CalendarDays size={16}/>{nextMeeting?formatDate(nextMeeting.date,{weekday:"short",day:"2-digit",month:"short"}):"Agende um encontro"}</span><span><Clock3 size={16}/>{nextMeeting?`${nextMeeting.start_time} — ${nextMeeting.end_time}`:"45 min sugeridos"}</span></div><div className="hero-actions"><button className="light-button" onClick={()=>nextMeeting?openMeeting(nextMeeting.id):setShowCreate(true)}>{nextMeeting?"Abrir preparação":"Criar reunião"}<ArrowUpRight size={16}/></button><div className="avatar-stack">{data.participants.filter(p=>p.meeting_id===nextMeeting?.id).slice(0,4).map(p=><Avatar key={p.person_id} person={getPerson(p.person_id)} small/>)}<span className="avatar-count">+{Math.max(0,data.participants.filter(p=>p.meeting_id===nextMeeting?.id).length-4)}</span></div></div></div>
            <div className="hero-photo" style={{backgroundImage:`linear-gradient(90deg, rgba(23,29,39,.02), rgba(23,29,39,.02)), url('/media/meeting-planning.webp')`}}><div className="photo-caption"><span>EM PAUTA</span><strong>Contexto compartilhado.<br/>Próximo passo visível.</strong></div></div>
          </section>
          <div className="dashboard-columns">
            <section className="section-block"><div className="section-heading"><div><span className="eyebrow">SEU RITMO</span><h2>Reuniões recentes</h2></div><button className="text-button" onClick={()=>setView("meetings")}>Ver todas <ArrowUpRight size={15}/></button></div><div className="meeting-card-grid">{[...data.meetings].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,3).map((m,i)=><MeetingCard key={m.id} meeting={m} project={getProject(m.project_id)} image={imageByMeeting[m.id]||`/media/${["meeting-direction","meeting-workshop","meeting-whiteboard","meeting-planning"][i%4]}.webp`} decisions={data.decisions.filter(d=>d.meeting_id===m.id).length} actions={data.actions.filter(a=>a.meeting_id===m.id).length} onClick={()=>openMeeting(m.id)}/>)}</div></section>
            <section className="section-block action-preview"><div className="section-heading"><div><span className="eyebrow">PARA ACOMPANHAR</span><h2>Próximas ações <span className="action-total">{openTasks.toString().padStart(2,"0")}</span></h2></div><button className="icon-button" onClick={()=>setView("actions")} aria-label="Ver plano de ação"><ArrowUpRight size={17}/></button></div><div className="overview-action-grid">{[...data.actions].filter(a=>a.status!=="done").sort((a,b)=>a.due_date.localeCompare(b.due_date)).slice(0,4).map((a,i)=>{const owner=getPerson(a.assignee_id);const project=getProject(a.project_id);const overdue=dateIsOverdue(a);return <article key={a.id} className={`overview-action-card tone-${i%4} ${overdue?"is-overdue":""}`}><div className="overview-action-head"><span className={`overview-priority priority-${a.priority}`}>{a.priority==="high"?"Alta":a.priority==="low"?"Baixa":"Normal"}</span><span className={`overview-action-date ${overdue?"late":""}`}>{overdue&&<CircleAlert size={12}/>} {formatDate(a.due_date)}</span></div><button className="overview-action-title" onClick={()=>setView("actions")}>{a.title}</button><div className="overview-action-foot"><span className="overview-action-project"><i style={{background:project?.color||"#425CF5"}}/>{project?.name||"Projeto"}</span><span className={`overview-action-owner ${owner?"":"unassigned"}`}>{owner?.name||"Sem responsável"}</span><button disabled={readOnly&&a.assignee_id!=="p-rafael"} className={`overview-action-check ${a.status==="done"?"checked":""}`} onClick={()=>changeTask(a)} aria-label={a.status==="done"?"Reabrir ação":"Concluir ação"}>{a.status==="done"&&<Check size={12}/>}</button></div></article>})}</div><button className="wide-quiet-button" onClick={()=>setView("actions")}>Abrir plano de ação <ChevronRight size={16}/></button></section>
          </div>
          <div className="insight-strip"><div className="insight-symbol"><Sparkles size={18}/></div><div><strong>Da conversa para o trabalho, com revisão humana.</strong><p>Organize anotações localmente. Confira as sugestões antes de salvar decisões ou criar tarefas.</p></div><button onClick={()=>openMeeting(data.meetings[0]?.id||"")}>Ver fluxo de revisão <ArrowUpRight size={15}/></button></div>
        </>}

        {view==="meetings"&&<>
          <div className="page-heading"><div><span className="eyebrow">HISTÓRICO E PREPARAÇÃO</span><h1>Reuniões</h1><p>Encontre o contexto, as decisões e as ações de cada conversa.</p></div>{!readOnly&&<button className="primary-button" onClick={()=>{setTemplateChoice(undefined);setShowCreate(true);}}><Plus size={18}/> Nova reunião</button>}</div>
          <div className="toolbar-card"><div className="filter-title"><Filter size={17}/> Filtrar</div><div className="filter-chips"><button className={meetingFilter==="all"?"selected":""} onClick={()=>setMeetingFilter("all")}>Todos os projetos</button>{data.projects.map(p=><button key={p.id} className={meetingFilter===p.id?"selected":""} onClick={()=>setMeetingFilter(p.id)}><span style={{background:p.color}}/>{p.name}</button>)}</div><select className="filter-select" value={meetingPerson} onChange={e=>setMeetingPerson(e.target.value)} aria-label="Filtrar por participante"><option value="all">Todos os participantes</option>{data.people.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select><select className="filter-select" value={meetingPeriod} onChange={e=>setMeetingPeriod(e.target.value)} aria-label="Filtrar por período"><option value="all">Qualquer período</option><option value="upcoming">Próximas</option><option value="month">Este mês</option><option value="past">Anteriores</option></select><span className="result-count">{visibleMeetings.length} reuniões</span></div>
          <div className="meeting-list-grid">{visibleMeetings.map((m,i)=><MeetingCard key={m.id} meeting={m} project={getProject(m.project_id)} image={imageByMeeting[m.id]||`/media/${["meeting-direction","meeting-workshop","meeting-whiteboard","meeting-planning"][i%4]}.webp`} decisions={data.decisions.filter(d=>d.meeting_id===m.id).length} actions={data.actions.filter(a=>a.meeting_id===m.id).length} onClick={()=>openMeeting(m.id)}/>)}</div>
          {!visibleMeetings.length&&<EmptyState title="Nenhuma reunião encontrada" text="Tente mudar os filtros ou criar uma nova reunião." action="Criar reunião" onAction={()=>setShowCreate(true)}/>}
        </>}

        {view==="actions"&&<>
          <div className="page-heading"><div><span className="eyebrow">DO COMBINADO À ENTREGA</span><h1>Plano de ação</h1><p>Responsáveis, prazos e vínculos com a conversa que gerou cada tarefa.</p></div><div className="heading-actions"><button className="secondary-button" onClick={()=>exportTasks("csv")}><ArrowDownToLine size={16}/> Exportar CSV</button><button className="primary-button" onClick={()=>exportTasks("json")}><ArrowDownToLine size={16}/> Exportar JSON</button></div></div>
          <section className="action-progress-banner" aria-label="Progresso geral do plano de ação"><div className="action-progress-orb" style={{background:`conic-gradient(var(--acid) ${progressPercent}%,var(--cobalt) 0)`}}><strong>{progressPercent}%</strong><span>ENTREGUE</span></div><div className="action-progress-body"><span className="eyebrow">RITMO DO PLANO</span><h2>{completedTasks} de {data.actions.length} ações concluídas</h2><p>Acompanhe o que está avançando e dê foco ao próximo passo.</p><div className="action-progress-track" role="progressbar" aria-label="Ações concluídas" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progressPercent}><span style={{width:`${progressPercent}%`}}/></div></div><div className="action-progress-counts"><span><i className="progress-open-dot"/>{openTasks} abertas</span><span><i className="progress-done-dot"/>{completedTasks} concluídas</span></div></section>
          <div className="task-summary-grid" aria-label="Filtros rápidos por estado"><button type="button" className="summary-open" aria-pressed={taskFilter==="open"} onClick={()=>setTaskFilter("open")}><i><ListChecks size={17}/></i><span className="task-kpi-value">{openTasks.toString().padStart(2,"0")}</span><small>Em aberto</small><b>{taskFilter==="open"?"Selecionado":"Ver ações"}</b></button><button type="button" className="summary-warning" aria-pressed={taskFilter==="overdue"} onClick={()=>setTaskFilter("overdue")}><i><Clock3 size={17}/></i><span className="task-kpi-value">{overdueTasks.toString().padStart(2,"0")}</span><small>Atrasadas</small><b>{taskFilter==="overdue"?"Selecionado":"Revisar prazo"}</b></button><button type="button" className="summary-unassigned" aria-pressed={taskFilter==="unassigned"} onClick={()=>setTaskFilter("unassigned")}><i><Users size={17}/></i><span className="task-kpi-value">{noOwner.toString().padStart(2,"0")}</span><small>Sem responsável</small><b>{taskFilter==="unassigned"?"Selecionado":"Atribuir"}</b></button><button type="button" className="summary-done" aria-pressed={taskFilter==="done"} onClick={()=>setTaskFilter("done")}><i><CheckCheck size={17}/></i><span className="task-kpi-value">{completedTasks.toString().padStart(2,"0")}</span><small>Concluídas</small><b>{taskFilter==="done"?"Selecionado":"Celebrar avanço"}</b></button></div>
          <div className="toolbar-card task-toolbar"><div className="task-filter-title"><Filter size={17}/><span>Explorar ações</span></div><div className="filter-chips" role="group" aria-label="Filtrar ações">{[["all","Todas"],["open","Em aberto"],["overdue","Atrasadas"],["unassigned","Sem responsável"],["done","Concluídas"]].map(([key,label])=><button key={key} type="button" aria-pressed={taskFilter===key} className={taskFilter===key?"selected":""} onClick={()=>setTaskFilter(key)}>{label}</button>)}</div><span className="result-count">{visibleActions.length} ações exibidas</span></div>
          <div className="task-card-grid">{visibleActions.map(task=><ActionCard key={task.id} task={task} project={getProject(task.project_id)} owner={getPerson(task.assignee_id)} people={data.people} readOnly={readOnly} canToggle={!readOnly||task.assignee_id===(role.includes("Participante")?"p-rafael":role.includes("Organizadora")?"p-marina":"p-ana")} meeting={data.meetings.find(m=>m.id===task.meeting_id)} agenda={data.agenda.find(a=>a.id===task.agenda_item_id)} onToggle={()=>changeTask(task)} onOpen={()=>openMeeting(task.meeting_id)} onUpdate={updates=>void run(()=>saveAndRefresh("action-update",{id:task.id,...updates},"Responsável, prazo ou prioridade atualizados."))}/>)}</div>
          {!visibleActions.length&&<EmptyState title="Tudo em dia por aqui" text="Nenhuma ação corresponde a esse filtro." action="Ver todas" onAction={()=>setTaskFilter("all")}/>}
        </>}

        {view==="templates"&&<>
          <div className="page-heading"><div><span className="eyebrow">PAUTAS REUTILIZÁVEIS</span><h1>Comece com um bom roteiro.</h1><p>Modelos curtos para reuniões que terminam com clareza e encaminhamentos.</p></div></div>
          <div className="template-grid">{templates.map(t=><button disabled={readOnly} className={`template-card template-${t.color}`} key={t.id} onClick={()=>{setTemplateChoice(t);setShowCreate(true);}}><div className="template-glyph">{t.icon}</div><span className="eyebrow">MODELO DE PAUTA</span><h2>{t.title}</h2><p>{t.subtitle}</p><div className="template-topics">{t.topics.map((topic,i)=><span key={topic}><b>0{i+1}</b>{topic}</span>)}</div><strong>{readOnly?"Visualização do modelo":"Usar este modelo"} <ArrowUpRight size={16}/></strong></button>)}</div>
          <div className="template-note"><LockKeyhole size={18}/><div><strong>Você mantém o controle da ata.</strong><p>O modelo só prepara a pauta. Participantes, registro, decisões e ações são revisados por você antes de salvar ou compartilhar.</p></div></div>
        </>}

        {view==="detail"&&currentMeeting&&<MeetingDetail key={currentMeeting.id} meeting={currentMeeting} data={data} getPerson={getPerson} getProject={getProject} personId={readOnly?"p-rafael":role.includes("Organizadora")?"p-marina":"p-ana"} readOnly={readOnly} onEdit={()=>{setEditingMeeting(currentMeeting);setTemplateChoice(undefined);setShowCreate(true);}} onBack={()=>{setView("meetings");setSelectedId("");}} onSave={saveAndRefresh} onRefresh={refresh} onNotice={setNotice} onError={setError}/ >}
        {view==="detail"&&!currentMeeting&&<EmptyState title="Escolha uma reunião" text="Abra uma reunião para consultar pauta, registro e encaminhamentos." action="Ver reuniões" onAction={()=>setView("meetings")}/>}
        <footer className="app-footer"><span>Ambiente demonstrativo · conteúdo fictício.</span><span>Desenvolvido por <strong>LMX Soluções Digitais/Segundo Almeida</strong></span></footer>
      </div>
    </main>

    {mobileNav&&<button className="nav-scrim" aria-label="Fechar navegação" onClick={()=>setMobileNav(false)}/>}
    {showCreate&&<CreateMeetingModal data={data} actor={actor} template={templateChoice} meeting={editingMeeting} onClose={()=>{setShowCreate(false);setEditingMeeting(undefined);}} onCreate={async payload=>run(async()=>{const op=editingMeeting?"meeting-edit":"meeting";const response=await fetch("/api/updates",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({op,...(editingMeeting?{id:editingMeeting.id}:{}),...payload})});const result=await readJson<ApiReply>(response);if(!response.ok)throw new Error(result.error||(editingMeeting?"Não foi possível atualizar a reunião.":"Não foi possível criar a reunião."));await refresh();setShowCreate(false);setEditingMeeting(undefined);setNotice(editingMeeting?"Reunião atualizada e registrada no histórico.":"Reunião criada. A pauta está pronta para revisão.");if(!editingMeeting){setSelectedId(result.id||"");setView("detail");}})}/> }
    {notice&&<div className="toast" role="status"><CheckCircle2 size={18}/>{notice}<button onClick={()=>setNotice("")} aria-label="Fechar aviso"><X size={15}/></button></div>}
  </div>;
}

function MetricCard({label,value,note,icon,color}:{label:string;value:number;note:string;icon:React.ReactNode;color:string}){return <div className={`metric-card metric-${color}`}><div className="metric-top"><span>{label}</span><i>{icon}</i></div><div className="metric-value">{value.toString().padStart(2,"0")}</div><p>{note}</p></div>}

function MeetingCard({meeting,project,image,decisions,actions,onClick}:{meeting:Meeting;project?:Project;image:string;decisions:number;actions:number;onClick:()=>void}){
  return <button className="meeting-card" onClick={onClick}><div className="meeting-cover" style={{backgroundImage:`url('${image}')`}}><span className="project-pill" style={{"--project":project?.color||"#425CF5"} as React.CSSProperties}>{project?.name||"Projeto"}</span><span className={`meeting-status ${meeting.status}`}>{meeting.status==="completed"?"Realizada":"Preparação"}</span></div><div className="meeting-card-content"><div className="meeting-date"><span>{formatDate(meeting.date,{weekday:"short"}).replace(".","").toUpperCase()}</span><strong>{meeting.date.slice(8,10)}</strong></div><div className="meeting-card-main"><div className="meeting-card-title"><h3>{meeting.title}</h3><ArrowUpRight size={17}/></div><p>{meeting.objective}</p><div className="meeting-card-meta"><span><Clock3 size={14}/>{meeting.start_time}</span><span><MessageSquareText size={14}/>{decisions} decisões</span><span><ListChecks size={14}/>{actions} ações</span></div></div></div></button>;
}

function ActionCard({task,project,owner,people=[],meeting,agenda,readOnly=false,canToggle=!readOnly,onToggle,onOpen,onUpdate}:{task:Action;project?:Project;owner?:Person;people?:Person[];meeting?:Meeting;agenda?:Agenda;readOnly?:boolean;canToggle?:boolean;onToggle:()=>void;onOpen:()=>void;onUpdate?:(updates:Record<string,unknown>)=>void}){return <article className={`action-card ${dateIsOverdue(task)?"action-overdue":""} ${task.status==="done"?"action-complete":""}`}><div className="action-card-top"><button disabled={!canToggle} className={`task-check ${task.status==="done"?"checked":""}`} onClick={onToggle} aria-label={task.status==="done"?"Reabrir ação":"Concluir ação"} title={task.status==="done"?"Reabrir ação":"Marcar como concluída"}>{task.status==="done"&&<Check size={13}/>}</button><select disabled={readOnly} className={`priority-tag priority-${task.priority}`} value={task.priority} aria-label="Prioridade da ação" onChange={e=>onUpdate?.({priority:e.target.value})}><option value="high">Prioridade alta</option><option value="medium">Normal</option><option value="low">Baixa</option></select>{dateIsOverdue(task)&&<span className="late-tag">Atrasada</span>}<button className="card-more" onClick={onOpen} aria-label="Abrir reunião relacionada"><MoreHorizontal size={18}/></button></div><h3>{task.title}</h3><p>{task.description||"Sem descrição adicional."}</p><div className="action-context"><span className="project-marker" style={{background:project?.color||"#425CF5"}}/>{project?.name||"Projeto"}{agenda&&<><i>·</i>{agenda.title}</>}</div><div className="action-card-bottom"><div className="owner-line"><Avatar person={owner} small/><select disabled={readOnly} value={task.assignee_id||""} aria-label="Responsável pela ação" onChange={e=>onUpdate?.({assigneeId:e.target.value})}><option value="">Sem responsável</option>{people.map(person=><option key={person.id} value={person.id}>{person.name}</option>)}</select></div><label className={`due-chip ${dateIsOverdue(task)?"due-late":""}`}><CalendarDays size={14}/><input disabled={readOnly} type="date" aria-label="Prazo da ação" value={task.due_date} onChange={e=>onUpdate?.({dueDate:e.target.value})}/></label></div><button className="source-link" onClick={onOpen}>Gerada em: {meeting?.title||"Reunião"}<ArrowUpRight size={13}/></button></article>}

function EmptyState({title,text,action,onAction}:{title:string;text:string;action:string;onAction:()=>void}){return <div className="empty-state"><div><CalendarDays size={22}/></div><h2>{title}</h2><p>{text}</p><button className="secondary-button" onClick={onAction}>{action}</button></div>}

function CreateMeetingModal({data,actor,template,meeting,onClose,onCreate}:{data:Data;actor:string;template?:Template;meeting?:Meeting;onClose:()=>void;onCreate:(payload:Record<string,unknown>)=>Promise<void>}){
  const defaultDate=()=>{const next=new Date();next.setDate(next.getDate()+2);return next.toISOString().slice(0,10);};
  const [title,setTitle]=useState(meeting?.title||template?.title||"");
  const [date,setDate]=useState(meeting?.date||defaultDate());
  const [startTime,setStartTime]=useState(meeting?.start_time||"10:00");
  const [endTime,setEndTime]=useState(meeting?.end_time||"10:45");
  const [projectId,setProjectId]=useState(meeting?.project_id||data.projects[0]?.id||"");
  const [objective,setObjective]=useState(meeting?.objective||template?.objective||"");
  const [facilitatorId,setFacilitatorId]=useState(meeting?.facilitator_id||data.people[0]?.id||"");
  const [selectedPeople,setSelectedPeople]=useState<string[]>(meeting?data.participants.filter(p=>p.meeting_id===meeting.id).map(p=>p.person_id):data.people.slice(0,3).map(p=>p.id));
  const [saving,setSaving]=useState(false);
  const [agenda,setAgenda]=useState<{title:string;presenterId:string;minutes:number}[]>(()=> (template?.topics||["Objetivo do encontro","Decisões e próximos passos"]).map((topic,index)=>({title:topic,presenterId:facilitatorId,minutes:index===0?15:10})));
  const submit=async(event:FormEvent)=>{event.preventDefault();setSaving(true);await onCreate({title,date,startTime,endTime,projectId,objective,facilitatorId,participants:selectedPeople,...(!meeting?{agenda:agenda.map(topic=>({title:topic.title,minutes:topic.minutes,presenterId:topic.presenterId}))}:{})});setSaving(false);};
  return <div className="modal-backdrop" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)onClose();}}><section className="create-modal" role="dialog" aria-modal="true" aria-labelledby="create-title"><div className="modal-heading"><div><span className="eyebrow">{meeting?"EDITAR REUNIÃO":"NOVO ENCONTRO"}</span><h2 id="create-title">{meeting?"Atualize os dados da conversa.":"Prepare o espaço da conversa."}</h2></div><button className="icon-button" onClick={onClose} aria-label="Fechar"><X size={20}/></button></div><form onSubmit={submit}><div className="form-grid"><label className="field field-wide">Título da reunião<input required value={title} onChange={e=>setTitle(e.target.value)} placeholder="Ex.: Revisão do próximo ciclo"/></label><label className="field">Projeto<select required value={projectId} onChange={e=>setProjectId(e.target.value)}>{data.projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label><label className="field">Facilitador<select value={facilitatorId} onChange={e=>setFacilitatorId(e.target.value)}>{data.people.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label><label className="field">Data<input type="date" required value={date} onChange={e=>setDate(e.target.value)}/></label><label className="field">Início<input type="time" value={startTime} onChange={e=>setStartTime(e.target.value)}/></label><label className="field">Término<input type="time" value={endTime} onChange={e=>setEndTime(e.target.value)}/></label><label className="field field-wide">Objetivo<textarea rows={2} value={objective} onChange={e=>setObjective(e.target.value)} placeholder="O que precisa estar claro ao final?"/></label></div><div className="form-section"><div className="form-section-heading"><strong>Quem participa</strong><span>Selecione as pessoas do projeto</span></div><div className="people-choice">{data.people.map(person=><button type="button" key={person.id} className={selectedPeople.includes(person.id)?"person-choice chosen":"person-choice"} onClick={()=>setSelectedPeople(current=>current.includes(person.id)?current.filter(id=>id!==person.id):[...current,person.id])}><Avatar person={person} small/><span>{person.name}</span>{selectedPeople.includes(person.id)&&<Check size={14}/>}</button>)}</div></div>{!meeting?<div className="form-section"><div className="form-section-heading"><strong>Pauta inicial</strong><span>Você poderá ajustar depois</span></div><div className="agenda-builder">{agenda.map((topic,index)=><div className="agenda-build-row" key={`${index}-${topic.title}`}><span>{String(index+1).padStart(2,"0")}</span><input aria-label={`Assunto ${index+1}`} value={topic.title} onChange={e=>setAgenda(items=>items.map((v,i)=>i===index?{...v,title:e.target.value}:v))}/><select aria-label={`Apresentador do assunto ${index+1}`} value={topic.presenterId} onChange={e=>setAgenda(items=>items.map((v,i)=>i===index?{...v,presenterId:e.target.value}:v))}>{data.people.map(person=><option key={person.id} value={person.id}>{person.name}</option>)}</select><label className="agenda-build-minutes"><span>min</span><input aria-label={`Minutos do assunto ${index+1}`} type="number" min="1" max="240" value={topic.minutes} onChange={e=>setAgenda(items=>items.map((v,i)=>i===index?{...v,minutes:Number(e.target.value)}:v))}/></label><button type="button" onClick={()=>setAgenda(items=>items.filter((_,i)=>i!==index))} aria-label="Remover tópico"><X size={15}/></button></div>)}<button type="button" className="add-topic" onClick={()=>setAgenda(items=>[...items,{title:"Novo assunto da pauta",presenterId:facilitatorId,minutes:10}])}><Plus size={15}/> Adicionar assunto</button></div></div>:<p className="helper-text">A pauta existente será preservada. Ajuste os tópicos na seção Pauta da reunião.</p>}<div className="modal-footer"><span><LockKeyhole size={14}/> Preparada por {actor}</span><button className="primary-button" type="submit" disabled={saving}>{saving?(meeting?"Salvando…":"Criando…"):(meeting?"Salvar alterações":"Criar reunião")}<ArrowUpRight size={16}/></button></div></form></section></div>;
}

function MeetingDetail({meeting,data,getPerson,getProject,personId,readOnly,onEdit,onBack,onSave,onRefresh,onNotice,onError}:{meeting:Meeting;data:Data;getPerson:(id:string|null|undefined)=>Person|undefined;getProject:(id:string)=>Project|undefined;personId:string;readOnly:boolean;onEdit:()=>void;onBack:()=>void;onSave:(op:string,payload:Record<string,unknown>,message:string)=>Promise<void>;onRefresh:()=>Promise<void>;onNotice:(value:string)=>void;onError:(value:string)=>void}){
  const [tab,setTab]=useState("Visão geral"),[notes,setNotes]=useState(meeting.notes),[internalNotes,setInternalNotes]=useState(meeting.internal_notes),[summary,setSummary]=useState(meeting.summary),[suggestions,setSuggestions]=useState<{type:"decision"|"action"|"pending"|"risk"|"summary";text:string;checked:boolean}[]>([]),[showMinutes,setShowMinutes]=useState(false),[hideInternal,setHideInternal]=useState(true),[newDecision,setNewDecision]=useState(""),[newAction,setNewAction]=useState(""),[newActionAgendaId,setNewActionAgendaId]=useState(""),[newAgendaTitle,setNewAgendaTitle]=useState(""),[newAgendaPresenter,setNewAgendaPresenter]=useState(meeting.facilitator_id),[newAgendaMinutes,setNewAgendaMinutes]=useState(10);
  const agenda=data.agenda.filter(item=>item.meeting_id===meeting.id).sort((a,b)=>a.position-b.position);
  const decisions=data.decisions.filter(item=>item.meeting_id===meeting.id);
  const actions=data.actions.filter(item=>item.meeting_id===meeting.id);
  const participants=data.participants.filter(p=>p.meeting_id===meeting.id).map(p=>getPerson(p.person_id)).filter(Boolean) as Person[];
  const project=getProject(meeting.project_id);
  const saveNotes=async()=>{await onSave("notes",{meetingId:meeting.id,notes,internalNotes,summary},"Registro e resumo salvos no D1.");};
  const suggest=()=>{
    const lines=notes.split(/[\n.!?]+/).map(line=>line.trim()).filter(line=>line.length>18);
    const result=lines.slice(0,8).map((line,index)=>({type:/risco|ameaça|pode comprometer|risco de/i.test(line)?"risk" as const:/pendente|falta|aguarda|bloqueio|depende de|não foi definido/i.test(line)?"pending" as const:/decid|aprov|defin|confirm/i.test(line)?"decision" as const:/validar|preparar|entregar|responsável|prazo|enviar|agendar|revisar|criar/i.test(line)?"action" as const:"summary" as const,text:line[0].toUpperCase()+line.slice(1),checked:index<3}));
    setSuggestions(result);if(!result.length)onError("Adicione anotações com frases completas para organizar sugestões.");else onNotice(`${result.length} sugestões locais preparadas para revisão.`);
  };
  const saveSuggestions=async()=>{
    const selected=suggestions.filter(s=>s.checked);
    if(!selected.length){onError("Selecione ao menos uma sugestão para salvar.");return;}
    try{for(const suggestion of selected){if(suggestion.type==="summary"||suggestion.type==="risk"||suggestion.type==="pending")continue;await fetch("/api/updates",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(suggestion.type==="decision"?{op:"decision",meetingId:meeting.id,title:suggestion.text,detail:"Sugestão local revisada antes do registro."}:{op:"action",meetingId:meeting.id,title:suggestion.text,description:"Criada a partir de anotações revisadas.",projectId:meeting.project_id,agendaItemId:agenda.find(item=>suggestion.text.toLowerCase().includes(item.title.toLowerCase().split(" ")[0]))?.id||"",dueDate:dateAfterDays(7),priority:"medium"})}).then(async r=>{const j=await readJson<ApiReply>(r);if(!r.ok)throw new Error(j.error||"Erro ao salvar sugestão.");});}const summaryAdds=selected.filter(s=>s.type==="summary"||s.type==="risk"||s.type==="pending").map(s=>`• ${s.type==="risk"?"Risco":s.type==="pending"?"Pendência":"Ponto"}: ${s.text}`);if(summaryAdds.length)await onSave("notes",{meetingId:meeting.id,notes,internalNotes,summary:[summary,...summaryAdds].filter(Boolean).join("\n")},"Resumo, riscos e pendências salvos após revisão.");await onRefresh();setSuggestions([]);onNotice(`${selected.length} sugestões revisadas foram salvas.`);}catch(e){onError(e instanceof Error?e.message:"Falha ao salvar sugestões.");}
  };
  const addDecision=async(e:FormEvent)=>{e.preventDefault();if(!newDecision.trim())return;try{await onSave("decision",{meetingId:meeting.id,title:newDecision,detail:"Adicionada durante a revisão da reunião."},"Decisão adicionada como pendente de confirmação.");setNewDecision("");}catch{}}
  const addAction=async(e:FormEvent)=>{e.preventDefault();if(!newAction.trim())return;try{await onSave("action",{meetingId:meeting.id,title:newAction,description:"",projectId:meeting.project_id,agendaItemId:newActionAgendaId,dueDate:dateAfterDays(7),priority:"medium",assigneeId:""},"Ação criada e vinculada à pauta; falta definir responsável e prazo final.");setNewAction("");setNewActionAgendaId("");}catch{}}
  const printMinutes=()=>window.print();

  return <div className="detail-page">
    <button className="back-link" onClick={onBack}><ArrowLeft size={16}/> Voltar para reuniões</button>
    <div className="detail-cover" style={{backgroundImage:`linear-gradient(90deg,rgba(23,29,39,.84),rgba(23,29,39,.1)),url('${imageByMeeting[meeting.id]||"/media/meeting-direction.webp"}')`}}><div><span className="detail-project">{project?.name||"Projeto"}</span><h1>{meeting.title}</h1><p>{meeting.objective}</p><div className="detail-meta"><span><CalendarDays size={15}/>{formatDate(meeting.date,{weekday:"long",day:"2-digit",month:"long"})}</span><span><Clock3 size={15}/>{meeting.start_time} — {meeting.end_time}</span><span><Users size={15}/>{participants.length} participantes</span></div></div><div className="detail-cover-actions"><button className="light-outline-button" onClick={()=>setShowMinutes(true)}><FileText size={16}/> Visualizar ata</button><button className="light-button" onClick={()=>setTab("Registro")}><MessageSquareText size={16}/> Registrar reunião</button>{!readOnly&&<button className="light-outline-button" onClick={onEdit}><Settings2 size={15}/> Editar dados</button>}</div></div>
    <div className="detail-tabs" role="tablist">{["Visão geral","Pauta","Registro","Decisões","Ações","Histórico"].map(item=><button role="tab" aria-selected={tab===item} className={tab===item?"active":""} key={item} onClick={()=>setTab(item)}>{item}{item==="Decisões"&&decisions.length>0?<span>{decisions.length}</span>:null}{item==="Ações"&&actions.length>0?<span>{actions.length}</span>:null}</button>)}</div>

    {tab==="Visão geral"&&<div className="detail-grid"><section className="detail-main-card"><div className="section-heading"><div><span className="eyebrow">PROPÓSITO</span><h2>O que precisa ficar claro</h2></div><span className={`meeting-status ${meeting.status}`}>{meeting.status==="completed"?"Realizada":"Preparação"}</span></div><p className="objective-large">{meeting.objective||"Objetivo não informado."}</p><div className="detail-stat-strip"><div><b>{agenda.length}</b><span>assuntos na pauta</span></div><div><b>{decisions.length}</b><span>decisões registradas</span></div><div><b>{actions.length}</b><span>ações vinculadas</span></div></div><div className="section-heading mini-heading"><div><span className="eyebrow">PARTICIPANTES</span><h3>Quem está nessa conversa</h3></div><span className="people-count">{participants.length} pessoas</span></div><div className="participant-list">{participants.map(person=><div className="participant-row" key={person.id}><Avatar person={person}/><span><strong>{person.name}</strong><small>{person.role}</small></span>{person.id===meeting.facilitator_id&&<em>Facilitador</em>}</div>)}</div></section><aside className="detail-side-card"><div className="section-heading"><div><span className="eyebrow">PONTOS DE ATENÇÃO</span><h3>O que precisa de movimento</h3></div></div><div className="attention-item attention-blue"><span>{decisions.filter(d=>d.status==="pending").length}</span><p>decisões aguardam confirmação</p><button onClick={()=>setTab("Decisões")}>Revisar <ChevronRight size={14}/></button></div><div className="attention-item attention-red"><span>{actions.filter(a=>dateIsOverdue(a)).length}</span><p>ações estão atrasadas</p><button onClick={()=>setTab("Ações")}>Acompanhar <ChevronRight size={14}/></button></div><div className="attention-item attention-lime"><span>{actions.filter(a=>!a.assignee_id&&a.status!=="done").length}</span><p>ações estão sem responsável</p><button onClick={()=>setTab("Ações")}>Atribuir <ChevronRight size={14}/></button></div><div className="activity-preview"><span className="eyebrow">ATIVIDADE RECENTE</span>{data.history.filter(h=>h.meeting_id===meeting.id).slice(0,3).map(item=><p key={item.id}><i/>{item.actor} {item.detail.toLowerCase()}</p>)}</div></aside></div>}

    {tab==="Pauta"&&<section className="detail-main-card full-card"><div className="section-heading"><div><span className="eyebrow">ROTEIRO DO ENCONTRO</span><h2>Uma pauta com tempo e condução.</h2></div><span className="duration-pill"><Clock3 size={14}/>{agenda.reduce((sum,item)=>sum+item.minutes,0)} min previstos</span></div><div className="agenda-timeline">{agenda.map((item,index)=><AgendaEditorCard key={item.id} item={item} index={index} presenter={getPerson(item.presenter_id)} people={data.people} readOnly={readOnly} onSave={updates=>onSave("agenda-update",{id:item.id,...updates},"Pauta atualizada e registrada no histórico.")}/>)}</div>{!readOnly&&<form className="agenda-add-form" onSubmit={async e=>{e.preventDefault();if(!newAgendaTitle.trim())return;await onSave("agenda",{meetingId:meeting.id,title:newAgendaTitle.trim(),presenterId:newAgendaPresenter,minutes:newAgendaMinutes,position:agenda.length+1},"Assunto incluído na pauta.");setNewAgendaTitle("");setNewAgendaMinutes(10);}}><input aria-label="Novo assunto da pauta" value={newAgendaTitle} onChange={e=>setNewAgendaTitle(e.target.value)} placeholder="Novo assunto da pauta…"/><select aria-label="Responsável por apresentar" value={newAgendaPresenter} onChange={e=>setNewAgendaPresenter(e.target.value)}>{data.people.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select><label className="agenda-minutes-field"><span>min</span><input aria-label="Tempo previsto em minutos" type="number" min="1" max="240" value={newAgendaMinutes} onChange={e=>setNewAgendaMinutes(Number(e.target.value))}/></label><button className="primary-button"><Plus size={15}/> Adicionar assunto</button></form>}</section>}

    {tab==="Registro"&&<div className="notes-layout"><section className="detail-main-card notes-card"><div className="section-heading"><div><span className="eyebrow">REGISTRO COMPARTILHÁVEL</span><h2>O que foi conversado?</h2></div><span className="autosave-state"><span/> salve quando terminar</span></div><p className="helper-text">Digite notas ou uma transcrição fictícia. As sugestões abaixo são locais e precisam da sua revisão antes de virar registro.</p><textarea className="notes-editor" value={notes} onChange={e=>setNotes(e.target.value)} placeholder="Registre pontos importantes, contexto e encaminhamentos…" readOnly={readOnly}/><div className="notes-tools"><span>{notes.trim().split(/\s+/).filter(Boolean).length} palavras</span>{!readOnly&&<><button className="secondary-button" onClick={suggest}><Sparkles size={15}/> Organizar anotações</button><button className="primary-button" onClick={saveNotes}><Check size={16}/> Salvar registro</button></>}</div><div className="summary-editor"><label htmlFor="meeting-summary">Resumo editável</label><textarea id="meeting-summary" value={summary} onChange={e=>setSummary(e.target.value)} placeholder="Pontos principais, pendências e riscos…" rows={4} readOnly={readOnly}/>{!readOnly&&<button className="secondary-button" onClick={saveNotes}><Check size={15}/> Salvar resumo</button>}</div>{!readOnly&&<div className="internal-note-box"><div><LockKeyhole size={16}/><strong>Notas internas</strong><span>Este campo só é entregue a perfis de organização.</span></div><textarea value={internalNotes} onChange={e=>setInternalNotes(e.target.value)} placeholder="Inclua observações restritas à organização…" rows={3}/></div>}{suggestions.length>0&&<div className="suggestion-panel"><div className="suggestion-heading"><div><span className="eyebrow">REVISÃO OBRIGATÓRIA</span><h3>Sugestões locais · {suggestions.length}</h3></div><span><Sparkles size={15}/> sem IA ou serviço externo</span></div><p>Revise cada item. Nada será salvo até você confirmar.</p>{suggestions.map((item,index)=><label className="suggestion-row" key={`${index}-${item.text}`}><input type="checkbox" checked={item.checked} onChange={e=>setSuggestions(list=>list.map((s,i)=>i===index?{...s,checked:e.target.checked}:s))}/><span className={`suggestion-type ${item.type}`}>{item.type==="decision"?"Decisão":item.type==="action"?"Ação":item.type==="pending"?"Pendência":item.type==="risk"?"Risco":"Resumo"}</span><textarea value={item.text} onChange={e=>setSuggestions(list=>list.map((s,i)=>i===index?{...s,text:e.target.value}:s))}/></label>)}{!readOnly&&<button className="primary-button" onClick={saveSuggestions}><CheckCheck size={16}/> Confirmar sugestões selecionadas</button>}</div>}</section><aside className="detail-side-card review-side"><div className="review-icon"><Sparkles size={18}/></div><span className="eyebrow">ASSISTÊNCIA LOCAL</span><h3>Organize antes de decidir.</h3><p>O sistema separa frases em possíveis decisões, ações, pendências, riscos e pontos de resumo usando regras locais simples. Você revisa e edita antes de salvar.</p><div className="privacy-note"><LockKeyhole size={15}/> O texto fica no seu banco D1. Não enviamos notas para serviços de IA.</div></aside></div>}

    {tab==="Decisões"&&<section className="detail-main-card full-card"><div className="section-heading"><div><span className="eyebrow">RASTREABILIDADE</span><h2>Decisões com confirmação.</h2></div><span className="duration-pill">{decisions.length} registros</span></div><p className="helper-text">Cada mudança de status registra autor, horário e valor anterior no histórico da reunião.</p><div className="decision-list">{decisions.map(decision=><DecisionCard key={decision.id} decision={decision} disabled={readOnly} onChange={status=>onSave("decision-status",{id:decision.id,status},`Decisão marcada como ${labelStatus(status).toLowerCase()}.`)}/>)}</div>{!readOnly&&<form className="inline-add" onSubmit={addDecision}><input value={newDecision} onChange={e=>setNewDecision(e.target.value)} placeholder="Registrar uma decisão para confirmar…"/><button className="secondary-button"><Plus size={15}/> Adicionar decisão</button></form>}</section>}

    {tab==="Ações"&&<div className="detail-main-card full-card"><div className="section-heading"><div><span className="eyebrow">PLANO DE AÇÃO</span><h2>Do combinado ao próximo passo.</h2></div><button className="secondary-button" onClick={()=>{const rows=actions.map(a=>({id:a.id,tarefa:a.title,descricao:a.description,projeto:getProject(a.project_id)?.name||"",assunto:data.agenda.find(g=>g.id===a.agenda_item_id)?.title||"",responsavel:getPerson(a.assignee_id)?.name||"Sem responsável",prazo:a.due_date,prioridade:a.priority,status:labelStatus(a.status),reuniao:meeting.title}));const url=URL.createObjectURL(new Blob([JSON.stringify(rows,null,2)],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download=`acoes-${meeting.id}.json`;a.click();URL.revokeObjectURL(url);onNotice("Ações da reunião exportadas em JSON.");}}><ArrowDownToLine size={15}/> Exportar ações</button></div><div className="detail-action-grid">{actions.map(action=><ActionCard key={action.id} task={action} project={getProject(action.project_id)} owner={getPerson(action.assignee_id)} people={data.people} readOnly={readOnly} canToggle={!readOnly||action.assignee_id===personId} meeting={meeting} agenda={data.agenda.find(a=>a.id===action.agenda_item_id)} onToggle={async()=>{await onSave("task-status",{id:action.id,status:action.status==="done"?"open":"done"},action.status==="done"?"Ação reaberta.":"Ação concluída.");}} onUpdate={updates=>onSave("action-update",{id:action.id,...updates},"Responsável, prazo ou prioridade atualizados.")} onOpen={()=>setTab("Pauta")}/>)}</div>{!readOnly&&<form className="inline-add" onSubmit={addAction}><input value={newAction} onChange={e=>setNewAction(e.target.value)} placeholder="Adicionar ação desta reunião…"/><select aria-label="Vincular ação a um assunto da pauta" value={newActionAgendaId} onChange={e=>setNewActionAgendaId(e.target.value)}><option value="">Vincular ao assunto da pauta…</option>{agenda.map(item=><option key={item.id} value={item.id}>{item.title}</option>)}</select><button className="secondary-button"><Plus size={15}/> Criar ação</button></form>}</div>}

    {tab==="Histórico"&&<section className="detail-main-card full-card"><div className="section-heading"><div><span className="eyebrow">TRILHA DE ALTERAÇÕES</span><h2>O que mudou e por quem.</h2></div><span className="duration-pill">{data.history.filter(h=>h.meeting_id===meeting.id).length} eventos recentes</span></div><div className="history-timeline">{data.history.filter(h=>h.meeting_id===meeting.id).map(item=><div className="history-row" key={item.id}><span className="history-dot"/><div><strong>{item.actor}</strong><p>{item.detail.replaceAll("confirmed","confirmada").replaceAll("pending","pendente").replaceAll("revised","revisada")}</p><small>{new Date(item.created_at).toLocaleString("pt-BR",{day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit"})} · {item.entity_type==="decision"?"Decisão":item.entity_type==="action"?"Ação":"Reunião"}</small></div><span className="history-action">{({created:"Criada",updated:"Atualizada",details_updated:"Detalhes atualizados",status_changed:"Status atualizado",notes_updated:"Registro atualizado"} as Record<string,string>)[item.action]||item.action.replaceAll("_"," ")}</span></div>)}</div></section>}

    <div className="detail-footer"><span><FileText size={15}/> {project?.name||"Projeto"} · {actions.length} ações vinculadas</span><button className="secondary-button" onClick={()=>setShowMinutes(true)}><FileText size={15}/> Gerar ata</button></div>
    {showMinutes&&<MinutesModal meeting={meeting} project={project} participants={participants} agenda={agenda} decisions={decisions} actions={actions} hideInternal={hideInternal} setHideInternal={setHideInternal} onClose={()=>setShowMinutes(false)} onPrint={printMinutes}/>}
  </div>;
}

function AgendaEditorCard({item,index,presenter,people,readOnly,onSave}:{item:Agenda;index:number;presenter?:Person;people:Person[];readOnly:boolean;onSave:(updates:Record<string,unknown>)=>Promise<void>}){
  const [editing,setEditing]=useState(false),[title,setTitle]=useState(item.title),[presenterId,setPresenterId]=useState(item.presenter_id||""),[minutes,setMinutes]=useState(item.minutes);
  const save=async()=>{if(!title.trim())return;await onSave({title:title.trim(),presenterId,minutes});setEditing(false);};
  const toggleStatus=()=>onSave({status:item.status==="done"?"open":"done"});
  return <article className={`agenda-timeline-item ${item.status==="done"?"agenda-item-done":""}`}>
    <div className="agenda-index">{String(index+1).padStart(2,"0")}</div>
    {editing?<div className="agenda-edit-fields"><input aria-label="Título do assunto" value={title} onChange={e=>setTitle(e.target.value)}/><select aria-label="Responsável por apresentar" value={presenterId} onChange={e=>setPresenterId(e.target.value)}><option value="">Sem apresentador</option>{people.map(person=><option key={person.id} value={person.id}>{person.name}</option>)}</select><label><span>min previstos</span><input aria-label="Minutos previstos" type="number" min="1" max="240" value={minutes} onChange={e=>setMinutes(Number(e.target.value))}/></label><button className="primary-button" onClick={save}><Check size={15}/> Salvar pauta</button><button className="agenda-cancel" onClick={()=>{setTitle(item.title);setPresenterId(item.presenter_id||"");setMinutes(item.minutes);setEditing(false);}}>Cancelar</button></div>:<><div className="agenda-content"><h3>{item.title}</h3><p><Avatar person={presenter} small/>{presenter?.name||"Sem apresentador"}</p></div><span className="agenda-time">{item.minutes} min</span><div className="agenda-actions"><button disabled={readOnly} className={`agenda-state ${item.status}`} onClick={toggleStatus}>{item.status==="done"?"Concluído":"Na pauta"}</button>{!readOnly&&<button className="agenda-edit-button" aria-label={`Editar pauta: ${item.title}`} onClick={()=>setEditing(true)}><Settings2 size={15}/></button>}</div></>}
  </article>;
}

function DecisionCard({decision,disabled=false,onChange}:{decision:Decision;disabled?:boolean;onChange:(status:string)=>void}){return <article className="decision-card"><div className={`decision-icon decision-${decision.status}`}>{decision.status==="confirmed"?<CheckCircle2 size={18}/>:decision.status==="revised"?<Settings2 size={17}/>:<Clock3 size={18}/>}</div><div className="decision-copy"><h3>{decision.title}</h3><p>{decision.detail}</p><small>Atualizada por {decision.updated_by} · {new Date(decision.updated_at).toLocaleString("pt-BR",{day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit"})}</small></div><select disabled={disabled} className={`decision-select status-${decision.status}`} value={decision.status} onChange={e=>onChange(e.target.value)} aria-label="Status da decisão"><option value="confirmed">Confirmada</option><option value="pending">Pendente</option><option value="revised">Revisada</option></select></article>}

function MinutesModal({meeting,project,participants,agenda,decisions,actions,hideInternal,setHideInternal,onClose,onPrint}:{meeting:Meeting;project?:Project;participants:Person[];agenda:Agenda[];decisions:Decision[];actions:Action[];hideInternal:boolean;setHideInternal:(value:boolean)=>void;onClose:()=>void;onPrint:()=>void}){return <div className="modal-backdrop print-backdrop"><section className="minutes-modal" role="dialog" aria-modal="true" aria-labelledby="minutes-title"><div className="minutes-controls"><div><span className="eyebrow">ATA DE REUNIÃO</span><h2 id="minutes-title">Pronta para revisar e imprimir.</h2></div><button className="icon-button" onClick={onClose} aria-label="Fechar"><X size={20}/></button></div><label className="toggle-line"><input type="checkbox" checked={hideInternal} onChange={e=>setHideInternal(e.target.checked)}/><span className="toggle-ui"/><span><LockKeyhole size={15}/> Ocultar notas internas na visualização compartilhável</span></label><article className="print-document"><div className="print-brand"><Image src="/media/said-set-logo-transparent.png" alt="Said & Set" width={1170} height={714} unoptimized/><span>ATA DE REUNIÃO</span></div><span className="eyebrow">{project?.name||"Projeto"}</span><h1>{meeting.title}</h1><div className="print-meta"><span>{formatDate(meeting.date,{day:"2-digit",month:"long",year:"numeric"})}</span><span>{meeting.start_time} — {meeting.end_time}</span><span>{participants.map(p=>p.name).join(", ")}</span></div><h2>Objetivo</h2><p>{meeting.objective||"Não informado."}</p><h2>Pauta</h2><ol>{agenda.map(item=><li key={item.id}>{item.title} <small>({item.minutes} min)</small></li>)}</ol><h2>Decisões</h2><ul>{decisions.map(item=><li key={item.id}><strong>{item.title}</strong> — {labelStatus(item.status)}<p>{item.detail}</p></li>)}</ul><h2>Plano de ação</h2><ul>{actions.map(item=><li key={item.id}><strong>{item.title}</strong> — {item.due_date} · {labelStatus(item.status)}</li>)}</ul>{meeting.summary&&<><h2>Resumo</h2><p>{meeting.summary}</p></>}{!hideInternal&&meeting.internal_notes&&<div className="print-internal"><h2>Notas internas</h2><p>{meeting.internal_notes}</p></div>}<footer>Desenvolvido por LMX Soluções Digitais/Segundo Almeida · conteúdo fictício</footer></article><div className="minutes-actions"><span><LockKeyhole size={15}/>{hideInternal?"Notas internas ocultadas":"Notas internas incluídas"}</span><button className="primary-button" onClick={onPrint}><FileText size={16}/> Imprimir ou salvar PDF</button></div></section></div>}

function LoginScreen({selectedRole,error,onEnter}:{selectedRole:string;error:string;onEnter:(role:string)=>Promise<void>}){
  const profiles=[
    {name:"Ana Costa",role:"Administradora",detail:"Visão completa e gestão do workspace",token:"blue",icon:<LayoutDashboard size={17}/>},
    {name:"Marina Alves",role:"Organizadora",detail:"Prepara reuniões e acompanha decisões",token:"lime",icon:<CalendarDays size={17}/>},
    {name:"Rafael Lima",role:"Participante",detail:"Consulta pautas, atas e ações atribuídas",token:"ink",icon:<Users size={17}/>},
  ];
  const [chosen,setChosen]=useState(selectedRole);
  const [submitting,setSubmitting]=useState(false);
  const [formError,setFormError]=useState("");
  const enter=async()=>{setSubmitting(true);setFormError("");try{await onEnter(chosen);}catch(e){setFormError(e instanceof Error?e.message:"Não foi possível entrar no workspace.");}finally{setSubmitting(false);}};
  return <main className="login-shell">
    <div className="login-stage">
    <section className="login-story">
      <div className="login-identity"><Link href="/" className="login-home-link" aria-label="Voltar à página inicial"><ArrowLeft size={17}/></Link><Image className="login-logo" src="/media/said-set-logo-inverse.png" alt="Said & Set" width={560} height={342} unoptimized/><span>REUNIÕES <i>·</i> DECISÕES <i>·</i> AÇÕES</span></div>
      <div className="login-story-copy"><span className="login-kicker"><i/> WORKSPACE SAID & SET</span><h1>O que é decidido<br/><em>ganha movimento.</em></h1><p>Prepare reuniões, confirme decisões e acompanhe cada ação do projeto.</p></div>
      <div className="login-editorial"><div className="login-editorial-copy"><span>DO REGISTRO À ENTREGA</span><strong>Uma visão conectada do projeto.</strong></div></div>
    </section>
    <section className="login-panel"><div className="login-card">
      <div className="login-panel-head"><span className="login-panel-icon"><Users size={17}/></span><span>ACESSO AO WORKSPACE</span></div><h2>Fazer login</h2><p className="login-intro">Selecione um perfil para acessar o workspace.</p>
      <div className="login-profiles" role="radiogroup" aria-label="Escolha um perfil">
        {profiles.map(profile=>{const value=`${profile.name} · ${profile.role}`;const active=chosen===value;return <button type="button" role="radio" aria-checked={active} key={value} className={`login-profile login-profile-${profile.token} ${active?"chosen":""}`} onClick={()=>setChosen(value)}><span className="login-profile-icon">{profile.icon}</span><span className="login-profile-copy"><strong>{profile.name}</strong><small>{profile.role} <i>·</i> {profile.detail}</small></span><span className="login-radio"/></button>;})}
      </div>
      {(error||formError)&&<p className="login-error" role="alert">{formError||error}</p>}
      <button className="login-submit" disabled={submitting} onClick={()=>void enter()}>{submitting?"Validando acesso…":"Fazer login"} <ArrowUpRight size={18}/></button>
      <div className="login-assurance"><LockKeyhole size={15}/><span>Acesso por perfil ao workspace.</span></div>
      <footer className="login-footnote"><span>Ambiente demonstrativo · conteúdo fictício.</span><span>Desenvolvido por <strong>LMX Soluções Digitais/Segundo Almeida</strong></span></footer>
    </div></section>
    </div>
  </main>;
}

export default App;
