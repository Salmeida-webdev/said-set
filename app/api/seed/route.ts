import { db } from "@/lib/d1-rest";
import { getDemoSession } from "@/lib/demo-session";

const projectRows = [
  ["proj-nova-identidade", "Nova identidade", "#425CF5", "Descoberta"],
  ["proj-portal-cliente", "Portal do cliente", "#D8EE70", "Construção"],
  ["proj-operacao-2027", "Operação 2027", "#B95149", "Planejamento"],
];
const peopleRows = [
  ["p-ana", "Ana Costa", "Product Lead", "", "#425CF5"],
  ["p-lucas", "Lucas Nogueira", "Design Lead", "", "#B95149"],
  ["p-marina", "Marina Alves", "Project Manager", "", "#D8EE70"],
  ["p-rafael", "Rafael Lima", "Tech Lead", "", "#171D27"],
  ["p-joana", "Joana Reis", "Customer Success", "", "#425CF5"],
  ["p-caio", "Caio Mendes", "Operations", "", "#B95149"],
];
const meetingRows = [
  ["meet-identity", "Direção visual · rodada 02", "2026-12-02", "10:00", "10:45", "proj-nova-identidade", "Validar as rotas visuais e fechar os próximos testes com usuários.", "p-ana", "A equipe prefere a rota B para o sistema principal. Falta confirmar a leitura em telas menores e conferir contraste nos estados de foco. Próximo passo: validar a proposta com três pessoas do time de atendimento.", "Nota interna: a rota A ainda pode ser reaproveitada no material de lançamento; alinhar antes de compartilhar externamente.", "A rota B avança para validação de contraste e leitura mobile. O time vai revisar as telas críticas até quinta-feira.", "scheduled"],
  ["meet-portal", "Portal do cliente · fluxo de acesso", "2026-12-01", "14:30", "15:15", "proj-portal-cliente", "Simplificar a entrada e revisar estados vazios do portal.", "p-marina", "O login será organizado em duas etapas. A recuperação de acesso precisa explicar o prazo e confirmar o envio sem expor o endereço completo.", "Nota interna: confirmar com suporte a estimativa de volume de chamados no primeiro mês.", "Fluxo aprovado para protótipo. Suporte revisa a linguagem e tecnologia valida o prazo de recuperação.", "completed"],
  ["meet-ops", "Planejamento de capacidade", "2026-11-26", "09:00", "09:40", "proj-operacao-2027", "Definir as prioridades da primeira quinzena e os responsáveis.", "p-caio", "A prioridade de dezembro é reduzir tarefas sem responsável e tornar o repasse entre áreas mais claro.", "Nota interna: a disponibilidade de duas pessoas ainda precisa ser confirmada.", "O time adotará uma revisão semanal de capacidade e vai testar o novo fluxo com uma squad.", "completed"],
  ["meet-retro", "Retrospectiva · ciclo de novembro", "2026-11-20", "16:00", "16:50", "proj-portal-cliente", "Registrar aprendizados e escolher um experimento para o próximo ciclo.", "p-lucas", "A documentação foi útil, mas o feedback chegou tarde em duas entregas. A equipe quer abrir uma revisão curta no meio do ciclo.", "Nota interna: manter a conversa sobre capacidade em um espaço separado da ata compartilhada.", "O próximo ciclo terá uma revisão intermediária de quinze minutos.", "completed"],
];
const agendaRows = [
  ["ag-1", "meet-identity", "Apresentação das rotas visuais", "p-lucas", 12, 1, "open"],
  ["ag-2", "meet-identity", "Acessibilidade e leitura mobile", "p-rafael", 15, 2, "open"],
  ["ag-3", "meet-identity", "Decisões e próximos passos", "p-ana", 10, 3, "open"],
  ["ag-4", "meet-portal", "Fluxo atual e pontos de abandono", "p-marina", 10, 1, "done"],
  ["ag-5", "meet-portal", "Recuperação de acesso", "p-rafael", 15, 2, "done"],
  ["ag-6", "meet-portal", "Aprovação do protótipo", "p-ana", 10, 3, "done"],
  ["ag-7", "meet-ops", "Prioridades da quinzena", "p-caio", 15, 1, "done"],
  ["ag-8", "meet-retro", "Sinais do último ciclo", "p-lucas", 20, 1, "done"],
];
const decisionRows = [
  ["dec-1", "meet-identity", "Avançar com a rota visual B", "A rota B será a base do próximo protótipo.", "confirmed", "Ana Costa", "2026-12-01T13:25:00.000Z"],
  ["dec-2", "meet-identity", "Revisar contraste em estados de foco", "Checar combinações e foco visível antes da validação.", "pending", "Marina Alves", "2026-12-01T13:28:00.000Z"],
  ["dec-3", "meet-portal", "Dividir recuperação de acesso em duas etapas", "Explicar envio e prazo de recuperação em estados separados.", "confirmed", "Ana Costa", "2026-12-01T15:09:00.000Z"],
  ["dec-4", "meet-portal", "Confirmar estimativa com suporte", "Validar volume esperado de chamados no lançamento.", "revised", "Joana Reis", "2026-12-01T15:14:00.000Z"],
  ["dec-5", "meet-ops", "Testar revisão semanal de capacidade", "Executar com uma squad na primeira quinzena.", "confirmed", "Caio Mendes", "2026-11-26T10:03:00.000Z"],
  ["dec-6", "meet-retro", "Abrir revisão intermediária no próximo ciclo", "Reunião curta de quinze minutos no meio do ciclo.", "confirmed", "Lucas Nogueira", "2026-11-20T17:02:00.000Z"],
];
const actionRows = [
  ["task-1", "meet-identity", "Validar contraste nos estados de foco", "Revisar navegação por teclado e foco visível.", "proj-nova-identidade", "ag-2", "p-rafael", "2026-12-04", "high", "open"],
  ["task-2", "meet-identity", "Preparar teste mobile da rota B", "Montar roteiro com três tarefas e registrar dúvidas.", "proj-nova-identidade", "ag-1", "p-lucas", "2026-12-05", "medium", "open"],
  ["task-3", "meet-identity", "Consolidar feedback do atendimento", "Reunir observações e devolver à equipe de produto.", "proj-nova-identidade", "ag-3", null, "2026-12-03", "medium", "open"],
  ["task-4", "meet-portal", "Validar o texto do e-mail de recuperação", "Conferir prazo, clareza e tom da mensagem.", "proj-portal-cliente", "ag-5", "p-joana", "2026-12-03", "high", "open"],
  ["task-5", "meet-portal", "Revisar comportamento em telas pequenas", "Validar formulário e estados de confirmação.", "proj-portal-cliente", "ag-6", "p-rafael", "2026-11-29", "medium", "open"],
  ["task-6", "meet-ops", "Confirmar capacidade do time de dezembro", "Fechar disponibilidade antes da revisão semanal.", "proj-operacao-2027", "ag-7", null, "2026-11-30", "high", "open"],
  ["task-7", "meet-retro", "Agendar revisão intermediária do ciclo", "Reservar quinze minutos com a squad.", "proj-portal-cliente", "ag-8", "p-marina", "2026-11-24", "low", "done"],
];

export async function POST(request: Request) {
  try {
    const session = await getDemoSession(request);
    if (!session) return Response.json({ error: "Entre no workspace antes de carregar os dados iniciais." }, { status: 401 });
    const existing = await db.prepare("SELECT COUNT(*) AS total FROM meetings").first<{ total: number }>();
    const now = new Date().toISOString();
    const auditRows = [
      ["log-seed", "meet-identity", "meeting", "meet-identity", "created", "Dados iniciais fictícios carregados pelo sistema.", "Sistema", now],
      ["log-agenda-review", "meet-identity", "agenda", "ag-2", "updated", "A pauta de acessibilidade foi revisada com tempo e responsável.", "Rafael Lima", "2026-12-01T13:12:00.000Z"],
      ["log-decision-confirmed", "meet-identity", "decision", "dec-1", "status_changed", "Avançar com a rota visual B: pendente → confirmed", "Ana Costa", "2026-12-01T13:25:00.000Z"],
      ["log-decision-pending", "meet-identity", "decision", "dec-2", "status_changed", "Revisar contraste em estados de foco: confirmed → pending", "Marina Alves", "2026-12-01T13:28:00.000Z"],
      ["log-action-assigned", "meet-identity", "action", "task-1", "details_updated", "Validar contraste nos estados de foco: prazo e responsável revisados.", "Ana Costa", "2026-12-01T13:36:00.000Z"],
      ["log-action-created", "meet-identity", "action", "task-3", "created", "Consolidar feedback do atendimento · sem responsável", "Ana Costa", "2026-12-01T13:42:00.000Z"],
    ];
    await db.batch(auditRows.map((r) => db.prepare("INSERT OR IGNORE INTO audit_log (id,meeting_id,entity_type,entity_id,action,detail,actor,created_at) VALUES (?,?,?,?,?,?,?,?)").bind(...r)));
    if ((existing?.total ?? 0) > 0) return Response.json({ seeded: false, message: "Os dados iniciais já estão disponíveis." });
    const statements = [
      ...projectRows.map((r) => db.prepare("INSERT OR IGNORE INTO projects (id,name,color,phase) VALUES (?,?,?,?)").bind(...r)),
      ...peopleRows.map((r) => db.prepare("INSERT OR IGNORE INTO people (id,name,role,avatar,color) VALUES (?,?,?,?,?)").bind(...r)),
      ...meetingRows.map((r) => db.prepare("INSERT OR IGNORE INTO meetings (id,title,date,start_time,end_time,project_id,objective,facilitator_id,notes,internal_notes,summary,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)").bind(...r, now, now)),
      ...[...["p-ana","p-lucas","p-rafael","p-joana"].map((p,i) => [`mp-identity-${i}`,"meet-identity",p]), ...["p-ana","p-marina","p-rafael","p-joana"].map((p,i) => [`mp-portal-${i}`,"meet-portal",p]), ...["p-caio","p-ana","p-marina"].map((p,i) => [`mp-ops-${i}`,"meet-ops",p]), ...["p-lucas","p-marina","p-joana"].map((p,i) => [`mp-retro-${i}`,"meet-retro",p])].map((r) => db.prepare("INSERT OR IGNORE INTO meeting_participants (id,meeting_id,person_id) VALUES (?,?,?)").bind(...r)),
      ...agendaRows.map((r) => db.prepare("INSERT OR IGNORE INTO agenda_items (id,meeting_id,title,presenter_id,minutes,position,status) VALUES (?,?,?,?,?,?,?)").bind(...r)),
      ...decisionRows.map((r) => db.prepare("INSERT OR IGNORE INTO decisions (id,meeting_id,title,detail,status,updated_by,updated_at) VALUES (?,?,?,?,?,?,?)").bind(...r)),
      ...actionRows.map((r) => db.prepare("INSERT OR IGNORE INTO action_items (id,meeting_id,title,description,project_id,agenda_item_id,assignee_id,due_date,priority,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)").bind(...r, now, now)),
    ];
    await db.batch(statements);
    return Response.json({ seeded: true, meetings: meetingRows.length });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Falha ao preparar os dados iniciais.";
    return Response.json({ error: message }, { status: 500 });
  }
}
