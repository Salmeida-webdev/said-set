import test from "node:test";
import assert from "node:assert/strict";
import worker from "../worker/api.mjs";
import { createLocalD1 } from "../scripts/local-d1.mjs";

test("sessão, dados, decisões, ações e permissões", async () => {
  const DB = createLocalD1();
  const call = (path, method = "GET", body, cookie) => worker.fetch(new Request("http://localhost" + path, {
    method, headers: { ...(body ? {"Content-Type":"application/json"} : {}), ...(cookie ? { Cookie: cookie } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  }), { DB });
  try {
    assert.equal((await call("/api/workspace")).status, 401);
    assert.equal((await call("/api/session", "POST", { role: "__proto__" })).status, 400);
    const admin = await call("/api/session", "POST", { role: "admin" });
    assert.equal(admin.status, 200);
    const cookie = admin.headers.get("set-cookie").split(";")[0];
    assert.equal((await call("/api/seed", "POST", undefined, cookie)).status, 200);
    const data = await (await call("/api/workspace", "GET", undefined, cookie)).json();
    assert.equal(data.meetings.length, 4);
    assert.ok(data.decisions.length && data.actions.length);
    const decision = data.decisions[0];
    assert.equal((await call("/api/updates", "POST", { op:"decision-status", id:decision.id, status:"revised" }, cookie)).status, 200);
    const after = await (await call("/api/workspace", "GET", undefined, cookie)).json();
    assert.equal(after.decisions.find(d => d.id === decision.id).status, "revised");
    assert.ok(after.history.some(h => h.entity_id === decision.id && h.actor === "Ana Costa"));
    const participant = await call("/api/session", "POST", { role:"participant" });
    const pc = participant.headers.get("set-cookie").split(";")[0];
    const visible = await (await call("/api/workspace", "GET", undefined, pc)).json();
    assert.ok(visible.meetings.every(m => !m.internal_notes));
    assert.ok(visible.actions.every(a => a.assignee_id === "p-rafael"));
    assert.equal((await call("/api/updates", "POST", {op:"decision-status",id:decision.id,status:"confirmed"}, pc)).status, 403);
    assert.equal((await call("/api/updates", "POST", {op:"task-status",id:"task-2",status:"done"}, pc)).status, 403);
    assert.equal((await call("/api/updates", "POST", {op:"task-status",id:"task-1",status:"done"}, pc)).status, 200);
    assert.equal((await call("/api/session", "DELETE", undefined, pc)).status, 200);
    assert.equal((await call("/api/session", "GET", undefined, pc)).status, 401);
  } finally { DB.close(); }
});

test("fluxo de reunião até ação e proteção de origem", async () => {
  const DB = createLocalD1();
  const call = (path, method, body, cookie, origin) => worker.fetch(new Request("https://saidset.netlify.app" + path, {
    method, headers: { ...(body ? {"Content-Type":"application/json"} : {}), ...(cookie ? {Cookie:cookie} : {}), ...(origin ? {Origin:origin} : {}) },
    ...(body ? {body:JSON.stringify(body)} : {}),
  }), {DB});
  try {
    assert.equal((await call("/api/session","POST",{role:"admin"},null,"https://example.org")).status,403);
    const session=await call("/api/session","POST",{role:"organizer"},null,"https://saidset.netlify.app");
    const cookie=session.headers.get("set-cookie").split(";")[0];
    await call("/api/seed","POST",undefined,cookie);
    const created=await call("/api/updates","POST",{op:"meeting",title:"Revisão do ciclo",date:"2027-01-08",startTime:"09:00",endTime:"10:00",projectId:"proj-portal-cliente",facilitatorId:"p-marina",participants:["p-marina"],agenda:[{title:"Entregas",presenterId:"p-marina",minutes:20}]},cookie);
    assert.equal(created.status,201);
    const {id}=await created.json();
    assert.equal((await call("/api/updates","POST",{op:"notes",meetingId:id,notes:"Equipe revisou o ciclo.",internalNotes:"Restrito",summary:"Revisão concluída."},cookie)).status,200);
    assert.equal((await call("/api/updates","POST",{op:"decision",meetingId:id,title:"Aprovar ciclo",detail:"Revisão humana"},cookie)).status,201);
    assert.equal((await call("/api/updates","POST",{op:"action",meetingId:id,projectId:"proj-portal-cliente",title:"Enviar registro",dueDate:"2027-01-10",priority:"high",assigneeId:"p-marina"},cookie)).status,201);
    assert.equal((await call("/api/updates","POST",{op:"action",meetingId:id,projectId:"proj-nova-identidade",title:"Inválida",dueDate:"2027-01-10"},cookie)).status,400);
    const data=await (await call("/api/workspace","GET",undefined,cookie)).json();
    assert.ok(data.meetings.some(m=>m.id===id));
    assert.ok(data.actions.some(a=>a.meeting_id===id&&a.assignee_id==="p-marina"));
    assert.ok(data.history.filter(h=>h.meeting_id===id).length>=4);
  } finally { DB.close(); }
});
