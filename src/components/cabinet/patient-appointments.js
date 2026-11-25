"use client";

import { useEffect, useState } from "react";
import { CalendarClock, Check, LoaderCircle, Plus, Stethoscope } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Modal, apiRequest, formatDateTime, notifyToast } from "@/components/owner/shared";
import { SessionDetail } from "@/components/cabinet/appointments";

const types = { INITIAL_CONSULTATION:"Consultation initiale",ASSESSMENT_SESSION:"Évaluation",THERAPY_SESSION:"Séance de thérapie",FOLLOW_UP:"Suivi",OTHER:"Autre" };
const statuses = { SCHEDULED:"À venir",CONFIRMED:"Confirmé",CHECKED_IN:"En cours",COMPLETED:"Terminé",NO_SHOW:"Absent",CANCELLED:"Annulé",RESCHEDULED:"Reporté" };
const kinds = { ASSESSMENT:"Évaluation",THERAPY:"Thérapie",CONSULTATION:"Consultation",OTHER:"Autre" };
const sessionStatuses = { IN_PROGRESS:"En cours",COMPLETED:"Terminée",INTERRUPTED:"Interrompue" };

export function PatientAppointmentTabs({ activeTab, clinicSlug, patientId, patient, permissions }) {
  const base = `/api/clinic/${encodeURIComponent(clinicSlug)}`;
  const [appointments,setAppointments]=useState([]); const [sessions,setSessions]=useState([]);
  const [refresh,setRefresh]=useState(0); const [create,setCreate]=useState(false); const [selectedSession,setSelectedSession]=useState(null); const [selectedAppointment,setSelectedAppointment]=useState(null);
  const [loadedKey,setLoadedKey]=useState("");
  const requestKey=`${activeTab}:${patientId}:${refresh}`;
  const appointmentsLoading=activeTab==="appointments"&&loadedKey!==requestKey;
  const sessionsLoading=activeTab==="sessions"&&loadedKey!==requestKey;
  useEffect(()=>{
    let active=true;
    if(activeTab==="appointments") apiRequest(`${base}/appointments?patientId=${patientId}&pageSize=50&from=1970-01-01T00:00:00.000Z&to=2100-01-01T00:00:00.000Z`).then(({appointments})=>{if(active)setAppointments(appointments)}).catch(()=>{if(active)setAppointments([])}).finally(()=>{if(active)setLoadedKey(requestKey)});
    if(activeTab==="sessions") apiRequest(`${base}/sessions?patientId=${patientId}&pageSize=50`).then(({sessions})=>{if(active)setSessions(sessions)}).catch(()=>{if(active)setSessions([])}).finally(()=>{if(active)setLoadedKey(requestKey)});
    return ()=>{active=false};
  },[activeTab,base,patientId,refresh,requestKey]);

  const orderedSessions=[...sessions].sort((a,b)=>{
    const activeA=a.status==="IN_PROGRESS", activeB=b.status==="IN_PROGRESS";
    if(activeA!==activeB)return activeA?-1:1;
    return new Date(b.endedAt??b.startedAt)-new Date(a.endedAt??a.startedAt);
  });

  async function cancel(id){try{await apiRequest(`${base}/appointments/${id}/cancel`,{method:"POST",body:"{}"});notifyToast("Le rendez-vous a été annulé.");setRefresh(v=>v+1)}catch(e){notifyToast(e.message,"error")}}
  async function noShow(id){try{await apiRequest(`${base}/appointments/${id}/no-show`,{method:"POST",body:"{}"});notifyToast("Le rendez-vous a été marqué comme absent.");setRefresh(v=>v+1)}catch(e){notifyToast(e.message,"error")}}
  async function confirm(id){try{await apiRequest(`${base}/appointments/${id}`,{method:"PATCH",body:JSON.stringify({status:"CONFIRMED"})});notifyToast("Le rendez-vous a été confirmé.");setRefresh(v=>v+1)}catch(e){notifyToast(e.message,"error")}}
  async function checkIn(id){try{await apiRequest(`${base}/appointments/${id}/check-in`,{method:"POST"});notifyToast("Le patient est arrivé.");setRefresh(v=>v+1)}catch(e){notifyToast(e.message,"error")}}

  return <>
    {activeTab==="appointments" ? (
      <Card><CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><CardTitle>Rendez-vous</CardTitle><p className="mt-1 text-sm text-muted">Réservations prévues pour ce patient.</p></div>{permissions.canCreateAppointments&&<Button type="button" onClick={()=>setCreate(true)}><Plus aria-hidden="true"/>Nouveau rendez-vous</Button>}</CardHeader><CardContent>{appointmentsLoading?<LoadingRows label="Chargement des rendez-vous"/>:appointments.length===0?<p className="rounded-lg border border-dashed border-line p-5 text-sm text-muted">Aucun rendez-vous enregistré pour ce patient.</p>:<div className="space-y-3">{appointments.map((appointment)=><article key={appointment.id} className="grid gap-3 rounded-xl border border-line bg-surface p-4 sm:grid-cols-[minmax(12rem,1fr)_auto_auto] sm:items-center"><div className="flex min-w-0 items-start gap-3"><span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><CalendarClock aria-hidden="true" className="size-5"/></span><div className="min-w-0"><p className="font-semibold">{formatDateTime(appointment.startAt)}</p><p className="mt-1 text-sm text-muted">{types[appointment.type]} · {appointment.durationMinutes} minutes · {appointment.source==="PHONE"?"Téléphone":appointment.source==="REFERRAL"?"Référence":appointment.source}</p><Badge className="mt-2" variant="secondary">{statuses[appointment.status]}</Badge></div></div><Button type="button" size="sm" variant="outline" onClick={()=>setSelectedAppointment(appointment)}>Détails</Button><div className="flex flex-wrap gap-2">{appointment.status==="SCHEDULED"&&permissions.canUpdateAppointments&&<Button type="button" size="sm" variant="success" onClick={()=>confirm(appointment.id)}><Check aria-hidden="true"/>Confirmer</Button>}{appointment.status==="CONFIRMED"&&permissions.canCheckInAppointments&&<Button type="button" size="sm" onClick={()=>checkIn(appointment.id)}><Check aria-hidden="true"/>Patient arrivé</Button>}{appointment.status==="CONFIRMED"&&permissions.canMarkNoShowAppointments&&<Button type="button" size="sm" variant="outline" onClick={()=>noShow(appointment.id)}>Absent</Button>}{["SCHEDULED","CONFIRMED"].includes(appointment.status)&&permissions.canCancelAppointments&&<Button type="button" size="sm" variant="destructive" onClick={()=>cancel(appointment.id)}>Annuler</Button>}</div></article>)}</div>}</CardContent></Card>
    ) : (
      <Card><CardHeader><div><CardTitle>Séances</CardTitle><p className="mt-1 text-sm text-muted">Historique des prises en charge, y compris les séances sans réservation.</p></div></CardHeader><CardContent>{sessionsLoading?<LoadingRows label="Chargement des séances"/>:sessions.length===0?<p className="rounded-lg border border-dashed border-line p-5 text-sm text-muted">Aucune séance enregistrée pour ce patient.</p>:<div className="space-y-3">{orderedSessions.map((session)=><article key={session.id} className={`grid gap-3 rounded-xl border p-4 sm:grid-cols-[minmax(12rem,1fr)_auto_auto] sm:items-center ${session.status==="IN_PROGRESS"?"border-warning/50 bg-warning/5 shadow-sm":"border-line bg-surface"}`}><div className="flex min-w-0 items-start gap-3"><span className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${session.status==="IN_PROGRESS"?"animate-pulse bg-warning/15 text-warning motion-reduce:animate-none":"bg-surface-soft text-muted"}`}><Stethoscope aria-hidden="true" className="size-5"/></span><div className="min-w-0"><p className="font-semibold">{formatDateTime(session.startedAt)}</p><p className="mt-1 text-sm text-muted">{kinds[session.kind]} · {session.appointment?"Liée à un rendez-vous":"Sans rendez-vous"}</p><div className="mt-2 flex flex-wrap gap-2"><Badge variant={session.status==="IN_PROGRESS"?"warning":session.status==="COMPLETED"?"success":"secondary"}>{sessionStatuses[session.status]}</Badge><Badge variant="outline">{session.status==="IN_PROGRESS"?<LiveSessionDuration startedAt={session.startedAt}/>:session.durationMinutes!=null?`${session.durationMinutes} min`:"Durée indisponible"}</Badge><Badge variant="outline">{session._count?.sessionNotes??0} note{session._count?.sessionNotes===1?"":"s"}</Badge></div></div></div>{permissions.canViewSessions&&<Button type="button" size="sm" variant="outline" onClick={()=>setSelectedSession(session)}>Détail de la séance</Button>}</article>)}</div>}</CardContent></Card>
    )}
    {create&&<CreateAppointmentModal base={base} patient={patient} onClose={()=>setCreate(false)} onCreated={()=>{setCreate(false);setRefresh(v=>v+1)}} />}
    {selectedAppointment&&<Modal title="Détail du rendez-vous" onClose={()=>setSelectedAppointment(null)}><div className="space-y-4"><div className="rounded-xl border border-line bg-surface-soft p-4"><p className="text-xs font-medium uppercase tracking-wide text-muted">Horaire réservé</p><p className="mt-1 text-lg font-semibold">{formatDateTime(selectedAppointment.startAt)}</p></div><div className="grid gap-2 sm:grid-cols-2"><AppointmentInfo label="Statut">{statuses[selectedAppointment.status]}</AppointmentInfo><AppointmentInfo label="Motif">{types[selectedAppointment.type]}</AppointmentInfo><AppointmentInfo label="Durée prévue">{selectedAppointment.durationMinutes} minutes</AppointmentInfo><AppointmentInfo label="Réservation">{selectedAppointment.source==="PHONE"?"Téléphone":selectedAppointment.source==="REFERRAL"?"Référence":selectedAppointment.source}</AppointmentInfo></div>{selectedAppointment.notes&&<AppointmentInfo label="Notes">{selectedAppointment.notes}</AppointmentInfo>}<div className="flex justify-end"><Button type="button" variant="outline" onClick={()=>setSelectedAppointment(null)}>Fermer</Button></div></div></Modal>}{selectedSession&&<SessionDetail base={base} sessionId={selectedSession.id} permissions={permissions} onClose={()=>setSelectedSession(null)} />}
  </>;
}

function AppointmentInfo({ label, children }) { return <div className="rounded-lg bg-surface-soft p-3"><p className="text-xs font-medium uppercase tracking-wide text-muted">{label}</p><div className="mt-1 whitespace-pre-wrap text-sm font-medium">{children}</div></div>; }

function LoadingRows({ label }) {
  return <div role="status" aria-live="polite" className="space-y-3"><span className="sr-only">{label}</span>{[0,1,2].map((row)=><div key={row} className="flex animate-pulse items-center gap-3 rounded-xl border border-line bg-surface p-4 motion-reduce:animate-none"><span className="size-10 shrink-0 rounded-lg bg-surface-soft"/><div className="flex-1 space-y-2"><div className="h-4 w-40 max-w-full rounded bg-surface-soft"/><div className="h-3 w-64 max-w-full rounded bg-surface-soft"/><div className="h-6 w-48 max-w-full rounded-full bg-surface-soft"/></div><LoaderCircle className="size-5 animate-spin text-muted motion-reduce:animate-none" aria-hidden="true"/></div>)}</div>;
}

function LiveSessionDuration({ startedAt }) {
  const [now,setNow]=useState(null);
  useEffect(()=>{const timer=window.setInterval(()=>setNow(Date.now()),1000);return()=>window.clearInterval(timer)},[]);
  if(now===null)return "Durée en cours";
  const seconds=Math.max(0,Math.floor((now-new Date(startedAt).getTime())/1000));
  return `En cours · ${Math.floor(seconds/60)} min`;
}

function CreateAppointmentModal({ base, patient, onClose, onCreated }) {
  const [startAt,setStartAt]=useState(""); const [duration,setDuration]=useState("30"); const [type,setType]=useState("OTHER"); const [source,setSource]=useState("PHONE"); const [notes,setNotes]=useState(""); const [saving,setSaving]=useState(false);
  async function submit(event){event.preventDefault();setSaving(true);try{await apiRequest(`${base}/appointments`,{method:"POST",body:JSON.stringify({patientId:patient.id,startAt:new Date(startAt).toISOString(),durationMinutes:Number(duration),type,source,notes:notes||null})});notifyToast("Le rendez-vous a été créé.");onCreated()}catch(e){notifyToast(e.message,"error")}finally{setSaving(false)}}
  return <Modal title="Nouveau rendez-vous" onClose={onClose}><form className="space-y-3" onSubmit={submit}><p className="text-sm font-medium">{patient.firstName} {patient.lastName} — {patient.patientCode}</p><label className="block space-y-1 text-sm">Date et heure<Input type="datetime-local" value={startAt} onChange={(event)=>setStartAt(event.target.value)} required/></label><div className="grid gap-3 sm:grid-cols-2"><label className="space-y-1 text-sm">Durée (minutes)<Input type="number" inputMode="numeric" min="5" max="240" step="1" required value={duration} onChange={(event)=>setDuration(event.target.value)}/><span className="block text-xs text-muted">Entre 5 et 240 minutes.</span></label><label className="text-sm">Type<select className="h-10 w-full rounded-lg border border-line bg-surface px-3" value={type} onChange={(event)=>setType(event.target.value)}>{Object.entries(types).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label></div><label className="block text-sm">Source<select className="h-10 w-full rounded-lg border border-line bg-surface px-3" value={source} onChange={(event)=>setSource(event.target.value)}><option value="PHONE">Téléphone</option><option value="REFERRAL">Référence</option></select></label><label className="block text-sm">Notes<textarea className="min-h-20 w-full rounded-lg border border-line bg-surface p-3" value={notes} onChange={(event)=>setNotes(event.target.value)}/></label><div className="flex justify-end"><Button type="submit" disabled={saving}><Check aria-hidden="true"/>{saving?"Enregistrement…":"Créer le rendez-vous"}</Button></div></form></Modal>;
}
