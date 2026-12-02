import { db } from "@/lib/d1-rest";
import { getDemoSession } from "@/lib/demo-session";

type Body = Record<string, unknown>;
const text = (value: unknown, fallback = "") => typeof value === "string" ? value.trim() : fallback;
const id = () => crypto.randomUUID();
const allowedDecision = new Set(["confirmed", "pending", "revised"]);
const allowedTask = new Set(["open", "done"]);

async function log(db: typeof import("@/lib/d1-rest").db, meetingId: string, entityType: string, entityId: string, action: string, detail: string, actor: string) {
  await db.prepare("INSERT INTO audit_log (id,meeting_id,entity_type,entity_id,action,detail,actor,created_at) VALUES (?,?,?,?,?,?,?,?)")
    .bind(id(), meetingId, entityType, entityId, action, detail, actor, new Date().toISOString()).run();
}

export async function POST(request: Request) {
  try {
    const session = await getDemoSession(request);
    if (!session) return Response.json({ error: "Sua sessão expirou. Entre novamente para continuar." }, { status: 401 });
    const body = await request.json() as Body;
    const op = text(body.op);
    const actor = session.actor;
    if (session.role === "participant") {
      if (op !== "task-status") return Response.json({ error: "O perfil participante pode atualizar apenas o status das próprias ações." }, { status: 403 });
      const ownedAction = await db.prepare("SELECT assignee_id FROM action_items WHERE id=?").bind(text(body.id)).first<{ assignee_id: string | null }>();
      if (!ownedAction || ownedAction.assignee_id !== session.personId) return Response.json({ error: "Essa ação não está atribuída ao seu perfil." }, { status: 403 });
    }
    const now = new Date().toISOString();

    if (op === "meeting") {
      const title = text(body.title);
      const date = text(body.date);
      const projectId = text(body.projectId);
      const facilitatorId = text(body.facilitatorId);
      if (!title || !date || !projectId || !facilitatorId) return Response.json({ error: "Informe título, data, projeto e facilitador." }, { status: 400 });
      const meetingId = id();
      const participants = Array.isArray(body.participants) ? body.participants.map((x) => text(x)).filter(Boolean) : [];
      const topics = Array.isArray(body.agenda) ? body.agenda as Body[] : [];
      const statements = [
        db.prepare("INSERT INTO meetings (id,title,date,start_time,end_time,project_id,objective,facilitator_id,notes,internal_notes,summary,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
          .bind(meetingId, title, date, text(body.startTime, "10:00"), text(body.endTime, "10:45"), projectId, text(body.objective), facilitatorId, "", "", "", "scheduled", now, now),
        ...participants.map((personId) => db.prepare("INSERT INTO meeting_participants (id,meeting_id,person_id) VALUES (?,?,?)").bind(id(), meetingId, personId)),
        ...topics.map((topic, index) => db.prepare("INSERT INTO agenda_items (id,meeting_id,title,presenter_id,minutes,position,status) VALUES (?,?,?,?,?,?,?)").bind(id(), meetingId, text(topic.title), text(topic.presenterId) || null, Number(topic.minutes) || 10, index + 1, "open")),
        db.prepare("INSERT INTO audit_log (id,meeting_id,entity_type,entity_id,action,detail,actor,created_at) VALUES (?,?,?,?,?,?,?,?)").bind(id(), meetingId, "meeting", meetingId, "created", "Reunião criada com dados de pauta e participantes.", actor, now),
      ];
      await db.batch(statements);
      return Response.json({ id: meetingId }, { status: 201 });
    }

    if (op === "meeting-edit") {
      const meetingId = text(body.id);
      const title = text(body.title);
      const date = text(body.date);
      const projectId = text(body.projectId);
      const facilitatorId = text(body.facilitatorId);
      if (!meetingId || !title || !date || !projectId || !facilitatorId) return Response.json({ error: "Informe título, data, projeto e facilitador." }, { status: 400 });
      const current = await db.prepare("SELECT id FROM meetings WHERE id=?").bind(meetingId).first();
      if (!current) return Response.json({ error: "Reunião não encontrada." }, { status: 404 });
      const participants = Array.isArray(body.participants) ? body.participants.map((x) => text(x)).filter(Boolean) : [];
      await db.prepare("UPDATE meetings SET title=?,date=?,start_time=?,end_time=?,project_id=?,objective=?,facilitator_id=?,updated_at=? WHERE id=?")
        .bind(title,date,text(body.startTime,"10:00"),text(body.endTime,"10:45"),projectId,text(body.objective),facilitatorId,now,meetingId).run();
      await db.prepare("DELETE FROM meeting_participants WHERE meeting_id=?").bind(meetingId).run();
      if (participants.length) await db.batch(participants.map((personId)=>db.prepare("INSERT INTO meeting_participants (id,meeting_id,person_id) VALUES (?,?,?)").bind(id(),meetingId,personId)));
      await log(db,meetingId,"meeting",meetingId,"updated","Título, horário, projeto, objetivo ou participantes atualizados.",actor);
      return Response.json({ id: meetingId });
    }

    if (op === "notes") {
      const meetingId = text(body.meetingId);
      if (!meetingId) return Response.json({ error: "Reunião não informada." }, { status: 400 });
      await db.prepare("UPDATE meetings SET notes=?, internal_notes=?, summary=?, updated_at=? WHERE id=?")
        .bind(text(body.notes), text(body.internalNotes), text(body.summary), now, meetingId).run();
      await log(db, meetingId, "meeting", meetingId, "notes_updated", "Registro e resumo revisados.", actor);
      return Response.json({ saved: true });
    }

    if (op === "agenda") {
      const meetingId = text(body.meetingId);
      const title = text(body.title);
      if (!meetingId || !title) return Response.json({ error: "Informe a reunião e o assunto da pauta." }, { status: 400 });
      const position = Number(body.position) || 1;
      const agendaId = id();
      await db.prepare("INSERT INTO agenda_items (id,meeting_id,title,presenter_id,minutes,position,status) VALUES (?,?,?,?,?,?,?)")
        .bind(agendaId, meetingId, title, text(body.presenterId) || null, Math.max(1, Number(body.minutes) || 10), position, "open").run();
      await log(db, meetingId, "agenda", agendaId, "created", title, actor);
      return Response.json({ id: agendaId }, { status: 201 });
    }

    if (op === "agenda-update") {
      const agendaId = text(body.id);
      const current = await db.prepare("SELECT meeting_id,title,presenter_id,minutes,status FROM agenda_items WHERE id=?").bind(agendaId).first<{meeting_id:string;title:string;presenter_id:string|null;minutes:number;status:string}>();
      if (!agendaId || !current) return Response.json({ error: "Assunto da pauta não encontrado." }, { status: 404 });
      const title = text(body.title, current.title);
      const presenterId = body.presenterId === undefined ? current.presenter_id : text(body.presenterId) || null;
      const minutes = body.minutes === undefined ? current.minutes : Number(body.minutes);
      const status = text(body.status, current.status);
      if (!title || !Number.isInteger(minutes) || minutes < 1 || minutes > 240 || !["open","done"].includes(status)) {
        return Response.json({ error: "Revise o título, o tempo previsto e o status da pauta." }, { status: 400 });
      }
      await db.prepare("UPDATE agenda_items SET title=?,presenter_id=?,minutes=?,status=? WHERE id=?").bind(title,presenterId,minutes,status,agendaId).run();
      await log(db,current.meeting_id,"agenda",agendaId,"updated",`${title}: pauta, apresentação, tempo ou status revisados.`,actor);
      return Response.json({ saved: true });
    }

    if (op === "decision") {
      const meetingId = text(body.meetingId);
      const title = text(body.title);
      if (!meetingId || !title) return Response.json({ error: "Informe o título da decisão." }, { status: 400 });
      const decisionId = id();
      await db.prepare("INSERT INTO decisions (id,meeting_id,title,detail,status,updated_by,updated_at) VALUES (?,?,?,?,?,?,?)")
        .bind(decisionId, meetingId, title, text(body.detail), "pending", actor, now).run();
      await log(db, meetingId, "decision", decisionId, "created", `${title} · pendente de confirmação`, actor);
      return Response.json({ id: decisionId }, { status: 201 });
    }

    if (op === "decision-status") {
      const decisionId = text(body.id);
      const status = text(body.status);
      if (!decisionId || !allowedDecision.has(status)) return Response.json({ error: "Status de decisão inválido." }, { status: 400 });
      const decision = await db.prepare("SELECT meeting_id,title,status FROM decisions WHERE id=?").bind(decisionId).first<{ meeting_id: string; title: string; status: string }>();
      if (!decision) return Response.json({ error: "Decisão não encontrada." }, { status: 404 });
      await db.prepare("UPDATE decisions SET status=?,updated_by=?,updated_at=? WHERE id=?").bind(status, actor, now, decisionId).run();
      await log(db, decision.meeting_id, "decision", decisionId, "status_changed", `${decision.title}: ${decision.status} → ${status}`, actor);
      return Response.json({ saved: true });
    }

    if (op === "action") {
      const meetingId = text(body.meetingId);
      const title = text(body.title);
      const projectId = text(body.projectId);
      const dueDate = text(body.dueDate);
      if (!meetingId || !title || !projectId || !dueDate) return Response.json({ error: "Informe tarefa, projeto e prazo." }, { status: 400 });
      const meeting = await db.prepare("SELECT project_id FROM meetings WHERE id=?").bind(meetingId).first<{ project_id: string }>();
      if (!meeting) return Response.json({ error: "Reunião não encontrada." }, { status: 404 });
      if (meeting.project_id !== projectId) return Response.json({ error: "A ação precisa usar o projeto da reunião." }, { status: 400 });
      const agendaItemId = text(body.agendaItemId);
      if (agendaItemId) {
        const agendaItem = await db.prepare("SELECT id FROM agenda_items WHERE id=? AND meeting_id=?").bind(agendaItemId, meetingId).first();
        if (!agendaItem) return Response.json({ error: "O assunto selecionado não pertence a esta reunião." }, { status: 400 });
      }
      const actionId = id();
      await db.prepare("INSERT INTO action_items (id,meeting_id,title,description,project_id,agenda_item_id,assignee_id,due_date,priority,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)")
        .bind(actionId, meetingId, title, text(body.description), projectId, agendaItemId || null, text(body.assigneeId) || null, dueDate, text(body.priority, "medium"), "open", now, now).run();
      await log(db, meetingId, "action", actionId, "created", `${title} · ${text(body.assigneeId) || "sem responsável"}`, actor);
      return Response.json({ id: actionId }, { status: 201 });
    }

    if (op === "action-update") {
      const actionId = text(body.id);
      if (!actionId) return Response.json({ error: "Ação não informada." }, { status: 400 });
      const action = await db.prepare("SELECT meeting_id,title,assignee_id,due_date,priority FROM action_items WHERE id=?").bind(actionId).first<{ meeting_id:string; title:string; assignee_id:string|null; due_date:string; priority:string }>();
      if (!action) return Response.json({ error: "Ação não encontrada." }, { status: 404 });
      const assigneeId = text(body.assigneeId) || null;
      const dueDate = text(body.dueDate, action.due_date);
      const priority = text(body.priority, action.priority);
      if (!["high","medium","low"].includes(priority)) return Response.json({ error: "Prioridade inválida." }, { status: 400 });
      await db.prepare("UPDATE action_items SET assignee_id=?,due_date=?,priority=?,updated_at=? WHERE id=?").bind(assigneeId,dueDate,priority,now,actionId).run();
      await log(db, action.meeting_id, "action", actionId, "details_updated", `${action.title}: responsável/prazo/prioridade revisados.`, actor);
      return Response.json({ saved: true });
    }

    if (op === "task-status") {
      const actionId = text(body.id);
      const status = text(body.status);
      if (!actionId || !allowedTask.has(status)) return Response.json({ error: "Status da ação inválido." }, { status: 400 });
      const action = await db.prepare("SELECT meeting_id,title,status FROM action_items WHERE id=?").bind(actionId).first<{ meeting_id: string; title: string; status: string }>();
      if (!action) return Response.json({ error: "Ação não encontrada." }, { status: 404 });
      await db.prepare("UPDATE action_items SET status=?,updated_at=? WHERE id=?").bind(status, now, actionId).run();
      await log(db, action.meeting_id, "action", actionId, "status_changed", `${action.title}: ${action.status} → ${status}`, actor);
      return Response.json({ saved: true });
    }

    return Response.json({ error: "Operação não reconhecida." }, { status: 400 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Não foi possível salvar a alteração.";
    return Response.json({ error: message }, { status: 500 });
  }
}
