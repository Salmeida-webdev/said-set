import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const projects = sqliteTable("projects", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  color: text("color").notNull().default("#425CF5"),
  phase: text("phase").notNull().default("Em andamento"),
});

export const people = sqliteTable("people", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  role: text("role").notNull(),
  avatar: text("avatar").notNull().default(""),
  color: text("color").notNull().default("#425CF5"),
});

export const meetings = sqliteTable("meetings", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  date: text("date").notNull(),
  startTime: text("start_time").notNull(),
  endTime: text("end_time").notNull(),
  projectId: text("project_id").notNull(),
  objective: text("objective").notNull().default(""),
  facilitatorId: text("facilitator_id").notNull(),
  notes: text("notes").notNull().default(""),
  internalNotes: text("internal_notes").notNull().default(""),
  summary: text("summary").notNull().default(""),
  status: text("status").notNull().default("scheduled"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
}, (table) => [index("meetings_date_idx").on(table.date), index("meetings_project_idx").on(table.projectId)]);

export const meetingParticipants = sqliteTable("meeting_participants", {
  id: text("id").primaryKey(),
  meetingId: text("meeting_id").notNull(),
  personId: text("person_id").notNull(),
}, (table) => [index("meeting_participants_meeting_idx").on(table.meetingId)]);

export const agendaItems = sqliteTable("agenda_items", {
  id: text("id").primaryKey(),
  meetingId: text("meeting_id").notNull(),
  title: text("title").notNull(),
  presenterId: text("presenter_id"),
  minutes: integer("minutes").notNull().default(10),
  position: integer("position").notNull().default(0),
  status: text("status").notNull().default("open"),
}, (table) => [index("agenda_meeting_idx").on(table.meetingId)]);

export const decisions = sqliteTable("decisions", {
  id: text("id").primaryKey(),
  meetingId: text("meeting_id").notNull(),
  title: text("title").notNull(),
  detail: text("detail").notNull().default(""),
  status: text("status").notNull().default("pending"),
  updatedBy: text("updated_by").notNull(),
  updatedAt: text("updated_at").notNull(),
}, (table) => [index("decisions_meeting_idx").on(table.meetingId), index("decisions_status_idx").on(table.status)]);

export const actionItems = sqliteTable("action_items", {
  id: text("id").primaryKey(),
  meetingId: text("meeting_id").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  projectId: text("project_id").notNull(),
  agendaItemId: text("agenda_item_id"),
  assigneeId: text("assignee_id"),
  dueDate: text("due_date").notNull(),
  priority: text("priority").notNull().default("medium"),
  status: text("status").notNull().default("open"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
}, (table) => [index("actions_meeting_idx").on(table.meetingId), index("actions_due_idx").on(table.dueDate), index("actions_assignee_idx").on(table.assigneeId)]);

export const auditLog = sqliteTable("audit_log", {
  id: text("id").primaryKey(),
  meetingId: text("meeting_id").notNull(),
  entityType: text("entity_type").notNull(),
  entityId: text("entity_id").notNull(),
  action: text("action").notNull(),
  detail: text("detail").notNull().default(""),
  actor: text("actor").notNull(),
  createdAt: text("created_at").notNull(),
}, (table) => [index("audit_meeting_idx").on(table.meetingId), index("audit_created_idx").on(table.createdAt)]);
