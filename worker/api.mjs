const SESSION_COOKIE = "said_set_demo_session";
const profiles = {
  admin: { actor: "Ana Costa", personId: "p-ana" },
  organizer: { actor: "Marina Alves", personId: "p-marina" },
  participant: { actor: "Rafael Lima", personId: "p-rafael" },
};
const text = (value, fallback = "") => typeof value === "string" ? value.trim() : fallback;
const newId = () => crypto.randomUUID();
const json = (data, status = 200, headers = {}) => Response.json(data, { status, headers: { "Cache-Control": "no-store", ...headers } });

function cookieValue(request) {
  const item = (request.headers.get("cookie") || "").split(";").map(value => value.trim()).find(value => value.startsWith(`${SESSION_COOKIE}=`));
  return item ? item.slice(SESSION_COOKIE.length + 1) : null;
}
async function digest(value) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(bytes)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}
async function getSession(request, db) {
  const token = cookieValue(request);
  if (!token) return null;
  const row = await db.prepare("SELECT user_id,role,actor,person_id,expires_at FROM demo_sessions WHERE session_hash=?").bind(await digest(token)).first();
  if (!row || row.expires_at <= new Date().toISOString()) return null;
  return { userId: row.user_id, role: row.role, actor: row.actor, personId: row.person_id };
}
async function audit(db, meetingId, entityType, entityId, action, detail, actor) {
  await db.prepare("INSERT INTO audit_log (id,meeting_id,entity_type,entity_id,action,detail,actor,created_at) VALUES (?,?,?,?,?,?,?,?)")
    .bind(newId(), meetingId, entityType, entityId, action, detail, actor, new Date().toISOString()).run();
}

const seed = async db => {
  const projects = [
    ["proj-nova-identidade", "Nova identidade", "#425CF5", "Descoberta"],
    ["proj-portal-cliente", "Portal do cliente", "#D8EE70", "Construção"],
    ["proj-operacao-2027", "Operação 2027", "#B95149", "Planejamento"],
  ];
  const people = [
    ["p-ana", "Ana Costa", "Product Lead", "", "#425CF5"],
    ["p-lucas", "Lucas Nogueira", "Design Lead", "", "#B95149"],
    ["p-marina", "Marina Alves", "Project Manager", "", "#D8EE70"],
    ["p-rafael", "Rafael Lima", "Tech Lead", "", "#171D27"],
    ["p-joana", "Joana Reis", "Customer Success", "", "#425CF5"],
    ["p-caio", "Caio Mendes", "Operations", "", "#B95149"],
  ];
  const now = new Date().toISOString();
  const meetings = [
    ["meet-identity", "Direção visual · rodada 02", "2026-12-02", "10:00", "10:45", "proj-nova-identidade", "Validar as rotas visuais e fechar os próximos testes com usuários.", "p-ana", "A equipe prefere a rota B para o sistema principal. Falta confirmar a leitura em telas menores e conferir contraste nos estados de foco. Próximo passo: validar a proposta com três pessoas do time de atendimento.", "Nota interna: a rota A ainda pode ser reaproveitada no material de lançamento; alinhar antes de compartilhar externamente.", "A rota B avança para validação de contraste e leitura mobile. O time vai revisar as telas críticas até quinta-feira.", "scheduled"],
    ["meet-portal", "Portal do cliente · fluxo de acesso", "2026-12-01", "14:30", "15:15", "proj-portal-cliente", "Simplificar a entrada e revisar estados vazios do portal.", "p-marina", "O login será organizado em duas etapas. A recuperação de acesso precisa explicar o prazo e confirmar o envio sem expor o endereço completo.", "Nota interna: confirmar com suporte a estimativa de volume de chamados no primeiro mês.", "Fluxo aprovado para protótipo. Suporte revisa a linguagem e tecnologia valida o prazo de recuperação.", "completed"],
    ["meet-ops", "Planejamento de capacidade", "2026-11-26", "09:00", "09:40", "proj-operacao-2027", "Definir as prioridades da primeira quinzena e os responsáveis.", "p-caio", "A prioridade de dezembro é reduzir tarefas sem responsável e tornar o repasse entre áreas mais claro.", "Nota interna: a disponibilidade de duas pessoas ainda precisa ser confirmada.", "O time adotará uma revisão semanal de capacidade e vai testar o novo fluxo com uma squad.", "completed"],
    ["meet-retro", "Retrospectiva · ciclo de novembro", "2026-11-20", "16:00", "16:50", "proj-portal-cliente", "Registrar aprendizados e escolher um experimento para o próximo ciclo.", "p-lucas", "A documentação foi útil, mas o feedback chegou tarde em duas entregas. A equipe quer abrir uma revisão curta no meio do ciclo.", "Nota interna: manter a conversa sobre capacidade em um espaço separado da ata compartilhada.", "O próximo ciclo terá uma revisão intermediária de quinze minutos.", "completed"],
  ];
  const agenda = [
    ["ag-1", "meet-identity", "Apresentação das rotas visuais", "p-lucas", 12, 1, "open"],
    ["ag-2", "meet-identity", "Acessibilidade e leitura mobile", "p-rafael", 15, 2, "open"],
    ["ag-3", "meet-identity", "Decisões e próximos passos", "p-ana", 10, 3, "open"],
    ["ag-4", "meet-portal", "Fluxo atual e pontos de abandono", "p-marina", 10, 1, "done"],
    ["ag-5", "meet-portal", "Recuperação de acesso", "p-rafael", 15, 2, "done"],
    ["ag-6", "meet-portal", "Aprovação do protótipo", "p-ana", 10, 3, "done"],
    ["ag-7", "meet-ops", "Prioridades da quinzena", "p-caio", 15, 1, "done"],
    ["ag-8", "meet-retro", "Sinais do último ciclo", "p-lucas", 20, 1, "done"],
  ];
  const decisions = [
    ["dec-1", "meet-identity", "Avançar com a rota visual B", "A rota B será a base do próximo protótipo.", "confirmed", "Ana Costa", "2026-12-01T13:25:00.000Z"],
    ["dec-2", "meet-identity", "Revisar contraste em estados de foco", "Checar combinações e foco visível antes da validação.", "pending", "Marina Alves", "2026-12-01T13:28:00.000Z"],
    ["dec-3", "meet-portal", "Dividir recuperação de acesso em duas etapas", "Explicar envio e prazo de recuperação em estados separados.", "confirmed", "Ana Costa", "2026-12-01T15:09:00.000Z"],
    ["dec-4", "meet-portal", "Confirmar estimativa com suporte", "Validar volume esperado de chamados no lançamento.", "revised", "Joana Reis", "2026-12-01T15:14:00.000Z"],
    ["dec-5", "meet-ops", "Testar revisão semanal de capacidade", "Executar com uma squad na primeira quinzena.", "confirmed", "Caio Mendes", "2026-11-26T10:03:00.000Z"],
    ["dec-6", "meet-retro", "Abrir revisão intermediária no próximo ciclo", "Reunião curta de quinze minutos no meio do ciclo.", "confirmed", "Lucas Nogueira", "2026-11-20T17:02:00.000Z"],
  ];
  const actions = [
    ["task-1", "meet-identity", "Validar contraste nos estados de foco", "Revisar navegação por teclado e foco visível.", "proj-nova-identidade", "ag-2", "p-rafael", "2026-12-04", "high", "open"],
    ["task-2", "meet-identity", "Preparar teste mobile da rota B", "Montar roteiro com três tarefas e registrar dúvidas.", "proj-nova-identidade", "ag-1", "p-lucas", "2026-12-05", "medium", "open"],
    ["task-3", "meet-identity", "Consolidar feedback do atendimento", "Reunir observações e devolver à equipe de produto.", "proj-nova-identidade", "ag-3", null, "2026-12-03", "medium", "open"],
    ["task-4", "meet-portal", "Validar o texto do e-mail de recuperação", "Conferir prazo, clareza e tom da mensagem.", "proj-portal-cliente", "ag-5", "p-joana", "2026-12-03", "high", "open"],
    ["task-5", "meet-portal", "Revisar comportamento em telas pequenas", "Validar formulário e estados de confirmação.", "proj-portal-cliente", "ag-6", "p-rafael", "2026-11-29", "medium", "open"],
    ["task-6", "meet-ops", "Confirmar capacidade do time de dezembro", "Fechar disponibilidade antes da revisão semanal.", "proj-operacao-2027", "ag-7", null, "2026-11-30", "high", "open"],
    ["task-7", "meet-retro", "Agendar revisão intermediária do ciclo", "Reservar quinze minutos com a squad.", "proj-portal-cliente", "ag-8", "p-marina", "2026-11-24", "low", "done"],
  ];
  const statements = [
    ...projects.map(row => db.prepare("INSERT OR IGNORE INTO projects (id,name,color,phase) VALUES (?,?,?,?)").bind(...row)),
    ...people.map(row => db.prepare("INSERT OR IGNORE INTO people (id,name,role,avatar,color) VALUES (?,?,?,?,?)").bind(...row)),
    ...meetings.map(row => db.prepare("INSERT OR IGNORE INTO meetings (id,title,date,start_time,end_time,project_id,objective,facilitator_id,notes,internal_notes,summary,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)").bind(...row, now, now)),
    ...[["p-ana","p-lucas","p-rafael","p-joana"].map((person,index)=>[`mp-identity-${index}`,"meet-identity",person]),["p-ana","p-marina","p-rafael","p-joana"].map((person,index)=>[`mp-portal-${index}`,"meet-portal",person]),["p-caio","p-ana","p-marina"].map((person,index)=>[`mp-ops-${index}`,"meet-ops",person]),["p-lucas","p-marina","p-joana"].map((person,index)=>[`mp-retro-${index}`,"meet-retro",person])].flat().map(row=>db.prepare("INSERT OR IGNORE INTO meeting_participants (id,meeting_id,person_id) VALUES (?,?,?)").bind(...row)),
    ...agenda.map(row => db.prepare("INSERT OR IGNORE INTO agenda_items (id,meeting_id,title,presenter_id,minutes,position,status) VALUES (?,?,?,?,?,?,?)").bind(...row)),
    ...decisions.map(row => db.prepare("INSERT OR IGNORE INTO decisions (id,meeting_id,title,detail,status,updated_by,updated_at) VALUES (?,?,?,?,?,?,?)").bind(...row)),
    ...actions.map(row => db.prepare("INSERT OR IGNORE INTO action_items (id,meeting_id,title,description,project_id,agenda_item_id,assignee_id,due_date,priority,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)").bind(...row, now, now)),
    ...[
      ["log-seed", "meet-identity", "meeting", "meet-identity", "created", "Dados iniciais fictícios carregados pelo sistema.", "Sistema", now],
      ["log-agenda-review", "meet-identity", "agenda", "ag-2", "updated", "A pauta de acessibilidade foi revisada com tempo e responsável.", "Rafael Lima", "2026-12-01T13:12:00.000Z"],
      ["log-decision-confirmed", "meet-identity", "decision", "dec-1", "status_changed", "Avançar com a rota visual B: pendente → confirmed", "Ana Costa", "2026-12-01T13:25:00.000Z"],
      ["log-decision-pending", "meet-identity", "decision", "dec-2", "status_changed", "Revisar contraste em estados de foco: confirmed → pending", "Marina Alves", "2026-12-01T13:28:00.000Z"],
      ["log-action-assigned", "meet-identity", "action", "task-1", "details_updated", "Validar contraste nos estados de foco: prazo e responsável revisados.", "Ana Costa", "2026-12-01T13:36:00.000Z"],
      ["log-action-created", "meet-identity", "action", "task-3", "created", "Consolidar feedback do atendimento · sem responsável", "Ana Costa", "2026-12-01T13:42:00.000Z"],
    ].map(row=>db.prepare("INSERT OR IGNORE INTO audit_log (id,meeting_id,entity_type,entity_id,action,detail,actor,created_at) VALUES (?,?,?,?,?,?,?,?)").bind(...row)),
  ];
  const existing = await db.prepare("SELECT COUNT(*) AS total FROM meetings").first();
  if ((existing?.total || 0) > 0) return { seeded: false, meetings: existing.total };
  await db.batch(statements);
  return { seeded: true, meetings: meetings.length };
};

async function workspace(request, db) {
  const session = await getSession(request, db);
  if (!session) return json({ error: "Inicie uma sessão para acessar o workspace." }, 401);
  const [projects, people, meetingRows, participantRows, agenda, decisions, actions, history] = await Promise.all([
    db.prepare("SELECT * FROM projects ORDER BY name").all(), db.prepare("SELECT * FROM people ORDER BY name").all(),
    db.prepare("SELECT * FROM meetings ORDER BY date DESC, start_time DESC").all(), db.prepare("SELECT * FROM meeting_participants").all(),
    db.prepare("SELECT * FROM agenda_items ORDER BY position").all(), db.prepare("SELECT * FROM decisions ORDER BY updated_at DESC").all(),
    db.prepare("SELECT * FROM action_items ORDER BY due_date").all(), db.prepare("SELECT * FROM audit_log ORDER BY created_at DESC").all(),
  ]);
  const meetingIds = session.role === "participant"
    ? new Set(participantRows.results.filter(item => item.person_id === session.personId).map(item => item.meeting_id))
    : new Set(meetingRows.results.map(item => item.id));
  const meetings = meetingRows.results.filter(item=>meetingIds.has(item.id)).map(item=>session.role === "participant"?{...item,internal_notes:""}:item);
  const visibleActions = actions.results.filter(item=>session.role !== "participant"?meetingIds.has(item.meeting_id):item.assignee_id===session.personId);
  const visibleProjectIds = new Set(meetings.map(item=>item.project_id));
  return json({
    session: { role: session.role, actor: session.actor, personId: session.personId },
    projects: session.role === "participant" ? projects.results.filter(item=>visibleProjectIds.has(item.id)) : projects.results,
    people: people.results, meetings, participants: participantRows.results.filter(item=>meetingIds.has(item.meeting_id)),
    agenda: agenda.results.filter(item=>meetingIds.has(item.meeting_id)), decisions: decisions.results.filter(item=>meetingIds.has(item.meeting_id)),
    actions: visibleActions, history: history.results.filter(item=>meetingIds.has(item.meeting_id)),
  });
}

async function update(request, db) {
  const session = await getSession(request, db);
  if (!session) return json({ error: "Sua sessão expirou. Entre novamente para continuar." }, 401);
  const body = await request.json().catch(()=>null);
  if (!body || typeof body !== "object") return json({ error: "Revise os dados enviados." }, 400);
  const op = text(body.op), actor = session.actor, now = new Date().toISOString();
  if (session.role === "participant") {
    if (op !== "task-status") return json({ error: "O perfil participante pode atualizar apenas o status das próprias ações." }, 403);
    const own = await db.prepare("SELECT assignee_id FROM action_items WHERE id=?").bind(text(body.id)).first();
    if (!own || own.assignee_id !== session.personId) return json({ error: "Essa ação não está atribuída ao seu perfil." }, 403);
  }
  if (op === "meeting" || op === "meeting-edit") {
    const title=text(body.title), date=text(body.date), projectId=text(body.projectId), facilitator=text(body.facilitatorId);
    if (!title||!date||!projectId||!facilitator) return json({error:"Informe título, data, projeto e facilitador."},400);
    const participants=Array.isArray(body.participants)?body.participants.map(x=>text(x)).filter(Boolean):[];
    const topics=Array.isArray(body.agenda)?body.agenda:[];
    if (op === "meeting") {
      const meetingId=newId();
      await db.batch([
        db.prepare("INSERT INTO meetings (id,title,date,start_time,end_time,project_id,objective,facilitator_id,notes,internal_notes,summary,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)").bind(meetingId,title,date,text(body.startTime,"10:00"),text(body.endTime,"10:45"),projectId,text(body.objective),facilitator,"","","","scheduled",now,now),
        ...participants.map(personId=>db.prepare("INSERT INTO meeting_participants (id,meeting_id,person_id) VALUES (?,?,?)").bind(newId(),meetingId,personId)),
        ...topics.map((topic,index)=>db.prepare("INSERT INTO agenda_items (id,meeting_id,title,presenter_id,minutes,position,status) VALUES (?,?,?,?,?,?,?)").bind(newId(),meetingId,text(topic.title),text(topic.presenterId)||null,Number(topic.minutes)||10,index+1,"open")),
        db.prepare("INSERT INTO audit_log (id,meeting_id,entity_type,entity_id,action,detail,actor,created_at) VALUES (?,?,?,?,?,?,?,?)").bind(newId(),meetingId,"meeting",meetingId,"created","Reunião criada com dados de pauta e participantes.",actor,now),
      ]);
      return json({id:meetingId},201);
    }
    const meetingId=text(body.id);
    if (!await db.prepare("SELECT id FROM meetings WHERE id=?").bind(meetingId).first()) return json({error:"Reunião não encontrada."},404);
    await db.prepare("UPDATE meetings SET title=?,date=?,start_time=?,end_time=?,project_id=?,objective=?,facilitator_id=?,updated_at=? WHERE id=?").bind(title,date,text(body.startTime,"10:00"),text(body.endTime,"10:45"),projectId,text(body.objective),facilitator,now,meetingId).run();
    await db.prepare("DELETE FROM meeting_participants WHERE meeting_id=?").bind(meetingId).run();
    if (participants.length) await db.batch(participants.map(personId=>db.prepare("INSERT INTO meeting_participants (id,meeting_id,person_id) VALUES (?,?,?)").bind(newId(),meetingId,personId)));
    await audit(db,meetingId,"meeting",meetingId,"updated","Título, horário, projeto, objetivo ou participantes atualizados.",actor);
    return json({id:meetingId});
  }
  if (op === "notes") {
    const meetingId=text(body.meetingId); if(!meetingId) return json({error:"Reunião não informada."},400);
    await db.prepare("UPDATE meetings SET notes=?, internal_notes=?, summary=?, updated_at=? WHERE id=?").bind(text(body.notes),text(body.internalNotes),text(body.summary),now,meetingId).run();
    await audit(db,meetingId,"meeting",meetingId,"notes_updated","Registro e resumo revisados.",actor); return json({saved:true});
  }
  if (op === "agenda") {
    const meetingId=text(body.meetingId),title=text(body.title); if(!meetingId||!title)return json({error:"Informe a reunião e o assunto da pauta."},400);
    const itemId=newId(); await db.prepare("INSERT INTO agenda_items (id,meeting_id,title,presenter_id,minutes,position,status) VALUES (?,?,?,?,?,?,?)").bind(itemId,meetingId,title,text(body.presenterId)||null,Math.max(1,Number(body.minutes)||10),Number(body.position)||1,"open").run();
    await audit(db,meetingId,"agenda",itemId,"created",title,actor);return json({id:itemId},201);
  }
  if (op === "agenda-update") {
    const itemId=text(body.id),current=await db.prepare("SELECT meeting_id,title,presenter_id,minutes,status FROM agenda_items WHERE id=?").bind(itemId).first();
    if(!itemId||!current)return json({error:"Assunto da pauta não encontrado."},404);
    const title=text(body.title,current.title),presenter=body.presenterId===undefined?current.presenter_id:text(body.presenterId)||null,minutes=body.minutes===undefined?current.minutes:Number(body.minutes),status=text(body.status,current.status);
    if(!title||!Number.isInteger(minutes)||minutes<1||minutes>240||!new Set(["open","done"]).has(status))return json({error:"Revise o título, o tempo previsto e o status da pauta."},400);
    await db.prepare("UPDATE agenda_items SET title=?,presenter_id=?,minutes=?,status=? WHERE id=?").bind(title,presenter,minutes,status,itemId).run();
    await audit(db,current.meeting_id,"agenda",itemId,"updated",`${title}: pauta, apresentação, tempo ou status revisados.`,actor);return json({saved:true});
  }
  if (op === "decision") {
    const meetingId=text(body.meetingId),title=text(body.title);if(!meetingId||!title)return json({error:"Informe o título da decisão."},400);
    const decisionId=newId();await db.prepare("INSERT INTO decisions (id,meeting_id,title,detail,status,updated_by,updated_at) VALUES (?,?,?,?,?,?,?)").bind(decisionId,meetingId,title,text(body.detail),"pending",actor,now).run();
    await audit(db,meetingId,"decision",decisionId,"created",`${title} · pendente de confirmação`,actor);return json({id:decisionId},201);
  }
  if (op === "decision-status") {
    const decisionId=text(body.id),status=text(body.status);if(!decisionId||!new Set(["confirmed","pending","revised"]).has(status))return json({error:"Status de decisão inválido."},400);
    const decision=await db.prepare("SELECT meeting_id,title,status FROM decisions WHERE id=?").bind(decisionId).first();if(!decision)return json({error:"Decisão não encontrada."},404);
    await db.prepare("UPDATE decisions SET status=?,updated_by=?,updated_at=? WHERE id=?").bind(status,actor,now,decisionId).run();
    await audit(db,decision.meeting_id,"decision",decisionId,"status_changed",`${decision.title}: ${decision.status} → ${status}`,actor);return json({saved:true});
  }
  if (op === "action") {
    const meetingId=text(body.meetingId),title=text(body.title),projectId=text(body.projectId),dueDate=text(body.dueDate);
    if(!meetingId||!title||!projectId||!dueDate)return json({error:"Informe tarefa, projeto e prazo."},400);
    const meeting=await db.prepare("SELECT project_id FROM meetings WHERE id=?").bind(meetingId).first();if(!meeting)return json({error:"Reunião não encontrada."},404);
    if(meeting.project_id!==projectId)return json({error:"A ação precisa usar o projeto da reunião."},400);
    const agendaItemId=text(body.agendaItemId);if(agendaItemId&&!await db.prepare("SELECT id FROM agenda_items WHERE id=? AND meeting_id=?").bind(agendaItemId,meetingId).first())return json({error:"O assunto selecionado não pertence a esta reunião."},400);
    const actionId=newId();await db.prepare("INSERT INTO action_items (id,meeting_id,title,description,project_id,agenda_item_id,assignee_id,due_date,priority,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)").bind(actionId,meetingId,title,text(body.description),projectId,agendaItemId||null,text(body.assigneeId)||null,dueDate,text(body.priority,"medium"),"open",now,now).run();
    await audit(db,meetingId,"action",actionId,"created",`${title} · ${text(body.assigneeId)||"sem responsável"}`,actor);return json({id:actionId},201);
  }
  if (op === "action-update") {
    const actionId=text(body.id);if(!actionId)return json({error:"Ação não informada."},400);
    const action=await db.prepare("SELECT meeting_id,title,assignee_id,due_date,priority FROM action_items WHERE id=?").bind(actionId).first();if(!action)return json({error:"Ação não encontrada."},404);
    const assignee=text(body.assigneeId)||null,dueDate=text(body.dueDate,action.due_date),priority=text(body.priority,action.priority);if(!new Set(["high","medium","low"]).has(priority))return json({error:"Prioridade inválida."},400);
    await db.prepare("UPDATE action_items SET assignee_id=?,due_date=?,priority=?,updated_at=? WHERE id=?").bind(assignee,dueDate,priority,now,actionId).run();
    await audit(db,action.meeting_id,"action",actionId,"details_updated",`${action.title}: responsável/prazo/prioridade revisados.`,actor);return json({saved:true});
  }
  if (op === "task-status") {
    const actionId=text(body.id),status=text(body.status);if(!actionId||!new Set(["open","done"]).has(status))return json({error:"Status da ação inválido."},400);
    const action=await db.prepare("SELECT meeting_id,title,status FROM action_items WHERE id=?").bind(actionId).first();if(!action)return json({error:"Ação não encontrada."},404);
    await db.prepare("UPDATE action_items SET status=?,updated_at=? WHERE id=?").bind(status,now,actionId).run();await audit(db,action.meeting_id,"action",actionId,"status_changed",`${action.title}: ${action.status} → ${status}`,actor);return json({saved:true});
  }
  return json({error:"Operação não reconhecida."},400);
}

const worker = {
  async fetch(request, env) {
    const url=new URL(request.url),path=url.pathname;
    if(request.method==="OPTIONS")return new Response(null,{status:204,headers:{"Allow":"GET, POST, DELETE, OPTIONS"}});
    if(request.method!=="GET"&&request.method!=="POST"&&request.method!=="DELETE")return json({error:"Método não permitido."},405);
    if(request.method!=="GET"){
      const origin=request.headers.get("Origin");
      const allowed=new Set(["https://saidset.netlify.app"]);
      const local=env.LOCAL_PREVIEW&&/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin||"");
      if(origin&&!allowed.has(origin)&&!local)return json({error:"Origem não autorizada."},403);
      if(Number(request.headers.get("Content-Length")||0)>65536)return json({error:"Solicitação muito grande."},413);
    }
    try {
      if(path==="/health"){await env.DB.prepare("SELECT 1 AS ok").first();return json({status:"ok",database:"connected"});}
      if(path==="/api/session"&&request.method==="GET"){
        const session=await getSession(request,env.DB);return session?json({session}):json({session:null},401);
      }
      if(path==="/api/session"&&request.method==="POST"){
        const body=await request.json().catch(()=>({})),role=text(body.role),profile=Object.hasOwn(profiles,role)?profiles[role]:null;if(!profile)return json({error:"Escolha um perfil válido."},400);
        const bytes=crypto.getRandomValues(new Uint8Array(32)),token=btoa(String.fromCharCode(...bytes)).replaceAll("+","-").replaceAll("/","_").replaceAll("=","");
        const userId=crypto.randomUUID(),now=new Date(),expires=new Date(now.getTime()+12*60*60*1000);
        await env.DB.prepare("DELETE FROM demo_sessions WHERE expires_at<=?").bind(now.toISOString()).run();
        await env.DB.prepare("INSERT INTO demo_sessions (session_hash,user_id,role,actor,person_id,expires_at,created_at) VALUES (?,?,?,?,?,?,?)").bind(await digest(token),userId,role,profile.actor,profile.personId,expires.toISOString(),now.toISOString()).run();
        return json({session:{userId,role,actor:profile.actor,personId:profile.personId}},200,{"Set-Cookie":`${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=43200; Secure`});
      }
      if(path==="/api/session"&&request.method==="DELETE"){
        const token=cookieValue(request);if(token)await env.DB.prepare("DELETE FROM demo_sessions WHERE session_hash=?").bind(await digest(token)).run();
        return json({signedOut:true},200,{"Set-Cookie":`${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0; Secure`});
      }
      if(path==="/api/seed"&&request.method==="POST"){
        if(!await getSession(request,env.DB))return json({error:"Entre no workspace antes de carregar os dados iniciais."},401);
        return json(await seed(env.DB));
      }
      if(path==="/api/workspace"&&request.method==="GET")return await workspace(request,env.DB);
      if(path==="/api/updates"&&request.method==="POST")return await update(request,env.DB);
      return json({error:"Rota não encontrada."},404);
    } catch(error) {
      console.error("Said & Set API:",error);
      return json({error:"Não foi possível concluir a solicitação. Tente novamente."},500);
    }
  },
};

export default worker;
