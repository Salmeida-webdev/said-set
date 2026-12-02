import { db } from "@/lib/d1-rest";
import { getDemoSession } from "@/lib/demo-session";

export async function GET(request: Request) {
  try {
    const session = await getDemoSession(request);
    if (!session) return Response.json({ error: "Inicie uma sessão para acessar o workspace." }, { status: 401, headers: { "Cache-Control": "no-store" } });
    const [projects, people, meetingRows, participantRows, agenda, decisions, actions, history] = await Promise.all([
      db.prepare("SELECT * FROM projects ORDER BY name").all(),
      db.prepare("SELECT * FROM people ORDER BY name").all(),
      db.prepare("SELECT * FROM meetings ORDER BY date DESC, start_time DESC").all(),
      db.prepare("SELECT * FROM meeting_participants").all(),
      db.prepare("SELECT * FROM agenda_items ORDER BY position").all(),
      db.prepare("SELECT * FROM decisions ORDER BY updated_at DESC").all(),
      db.prepare("SELECT * FROM action_items ORDER BY due_date").all(),
      db.prepare("SELECT * FROM audit_log ORDER BY created_at DESC").all(),
    ]);
    const meetings = meetingRows.results as Array<Record<string, unknown>>;
    const participants = participantRows.results as Array<Record<string, unknown>>;
    const meetingIds = session.role === "participant"
      ? new Set(participants.filter((item) => item.person_id === session.personId).map((item) => item.meeting_id as string))
      : new Set(meetings.map((item) => item.id as string));
    const visibleMeetings = meetings.filter((item) => meetingIds.has(item.id as string)).map((item) =>
      session.role === "participant" ? { ...item, internal_notes: "" } : item,
    );
    const visibleActions = (actions.results as Array<Record<string, unknown>>).filter((item) =>
      session.role !== "participant" ? meetingIds.has(item.meeting_id as string) : item.assignee_id === session.personId,
    );
    const visibleProjectIds = new Set(visibleMeetings.map((item) => item.project_id as string));
    return Response.json({
      session: { role: session.role, actor: session.actor, personId: session.personId },
      projects: session.role === "participant" ? projects.results.filter((item) => visibleProjectIds.has((item as Record<string, unknown>).id as string)) : projects.results,
      people: people.results,
      meetings: visibleMeetings,
      participants: participants.filter((item) => meetingIds.has(item.meeting_id as string)),
      agenda: agenda.results.filter((item) => meetingIds.has((item as Record<string, unknown>).meeting_id as string)),
      decisions: decisions.results.filter((item) => meetingIds.has((item as Record<string, unknown>).meeting_id as string)),
      actions: visibleActions,
      history: history.results.filter((item) => meetingIds.has((item as Record<string, unknown>).meeting_id as string)),
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Não foi possível carregar o espaço.";
    return Response.json({ error: message }, { status: 500 });
  }
}
