"use client";
import {useEffect,useState} from "react";
import {supabase} from "@/lib/supabase";
type AdminTask={id:string;title:string;platform:string;is_active:boolean};
export default function Dashboard(){
 const [p,P]=useState<any>(null);const [subs,S]=useState<any[]>([]);const [count,C]=useState(0);
 const [title,T]=useState("");const [desc,D]=useState("");const [url,U]=useState("");const [platform,F]=useState("TikTok");
 const [socialPlatform,SP]=useState("TikTok");const [handle,H]=useState("");const [msg,M]=useState("");
 const [adminSubs,AS]=useState<any[]>([]);const [adminTasks,AT]=useState<AdminTask[]>([]);const [reviewNote,RN]=useState("");
 async function load(){
  if(!supabase)return;
  const {data:{user}}=await supabase.auth.getUser();if(!user){location.replace("/login");return;}
  const [{data:profile},{data:s},{count:n}]=await Promise.all([
   supabase.from("profiles").select("*").eq("user_id",user.id).maybeSingle(),
   supabase.from("task_submissions").select("*,tasks(title)").eq("user_id",user.id).order("created_at",{ascending:false}),
   supabase.from("task_submissions").select("*",{count:"exact",head:true}).eq("user_id",user.id)
  ]);
  P(profile);S(s||[]);C(n||0);
  if(profile?.role==="admin"){
   const [{data:all},{data:taskRows}]=await Promise.all([
    supabase.from("task_submissions").select("*,tasks(title)").order("created_at",{ascending:false}),
    supabase.from("tasks").select("id,title,platform,is_active").order("created_at",{ascending:false})
   ]);
   AS(all||[]);AT(taskRows||[]);
  }
  if(profile&&!profile.onboarding_completed)location.replace("/onboarding");
 }
 useEffect(()=>{load()},[]);
 async function publish(){
  if(!supabase)return;
  if(!title.trim()||!desc.trim()){M("Enter a task title and instructions.");return;}
  if(url.trim()&&!url.trim().startsWith("https://")&&!url.trim().startsWith("http://")){M("Task links must start with https:// or http://.");return;}
  const {error}=await supabase.from("tasks").insert({title:title.trim(),description:desc.trim(),platform,target_url:url.trim()||null,is_active:true,proof_required:true});
  M(error?.message||"Task published.");
  if(!error){T("");D("");U("");load();}
 }
 async function toggleTask(task:AdminTask){
  if(!supabase)return;
  const {error}=await supabase.from("tasks").update({is_active:!task.is_active}).eq("id",task.id);
  M(error?.message||(task.is_active?"Task paused.":"Task published."));
  if(!error)load();
 }
 async function review(id:string,status:string){
  if(!supabase)return;
  const {error}=await supabase.from("task_submissions").update({status,review_note:reviewNote.trim()||null,reviewed_at:new Date().toISOString()}).eq("id",id);
  M(error?.message||"Submission reviewed.");
  if(!error){RN("");load();}
 }
 async function saveHandle(){
  if(!supabase||!p||!handle.trim())return;
  const {error}=await supabase.from("profiles").update({social_handles:{...(p.social_handles||{}),[socialPlatform]:handle.trim()}}).eq("user_id",p.user_id);
  M(error?.message||"Handle updated.");
  if(!error){H("");load();}
 }
 return <main>
  <header className="topbar"><a className="brand" href="/"><span className="brandmark">A</span><span>AdsUp</span></a><nav><a href="/dashboard">Dashboard</a><a href="/tasks">Tasks</a><button className="navbutton" onClick={()=>supabase?.auth.signOut().then(()=>location.replace("/"))}>Sign out</button></nav></header>
  <section className="page-heading"><div className="eyebrow">PARTICIPANT SPACE</div><h1>Welcome, {p?.full_name?.split(" ")[0]||"there"}.</h1><p className="muted">Your social profile, task activity and submissions.</p></section>
  <section className="dashboard dashboard-page">
   <div className="dash-metrics"><div><span>Tasks submitted</span><strong>{count}</strong></div><div><span>Approved tasks</span><strong>{subs.filter(x=>x.status==="approved").length}</strong></div><div><span>Awaiting review</span><strong>{subs.filter(x=>x.status==="pending").length}</strong></div></div>
   <div className="dash-section"><h2>Your social handles</h2><div className="handle-summary">{Object.entries(p?.social_handles||{}).filter(([,v])=>v).map(([k,v])=><span key={k}><b>{k}</b> {String(v)}</span>)}</div><p className="muted">Update a handle below.</p><div className="inline-form"><select value={socialPlatform} onChange={e=>SP(e.target.value)}>{["TikTok","Instagram","Facebook","X","YouTube","Other"].map(x=><option key={x}>{x}</option>)}</select><input value={handle} onChange={e=>H(e.target.value)} placeholder="@yourhandle"/><button onClick={saveHandle}>Save handle</button></div></div>
   <div className="dash-section"><div className="section-head"><div><div className="eyebrow">YOUR ACTIVITY</div><h2>Task submissions</h2></div><a className="primary" href="/tasks">Browse tasks →</a></div>{subs.length===0?<p className="muted">No task submissions yet.</p>:subs.map(s=><div className="submission-row" key={s.id}><b>{s.tasks?.title||"Task"}</b><span className="status-pill">{s.status}</span>{s.review_note&&<small>{s.review_note}</small>}</div>)}</div>
   {p?.role==="admin"&&<div className="dash-section admin-panel">
    <div className="eyebrow">ADMIN CONTROLS</div><h2>Publish a task</h2>
    <div className="admin-form"><label>Task title<input value={title} onChange={e=>T(e.target.value)}/></label><label>Platform<select value={platform} onChange={e=>F(e.target.value)}>{["TikTok","Instagram","Facebook","X","YouTube","Other"].map(x=><option key={x}>{x}</option>)}</select></label><label>Instructions<textarea value={desc} onChange={e=>D(e.target.value)}/></label><label>Task URL (optional)<input value={url} onChange={e=>U(e.target.value)} placeholder="https://..."/></label><button className="primary" disabled={!title.trim()||!desc.trim()} onClick={publish}>Publish task</button></div>
    <h2>Manage published tasks</h2>{adminTasks.length===0?<p className="muted">No tasks created yet.</p>:adminTasks.map(task=><div className="submission-row" key={task.id}><span><b>{task.title}</b><small>{task.platform} · {task.is_active?"Published":"Paused"}</small></span><button onClick={()=>toggleTask(task)}>{task.is_active?"Pause task":"Publish task"}</button></div>)}
    <h2>Review participant submissions</h2><label>Review note (optional)<input value={reviewNote} onChange={e=>RN(e.target.value)} placeholder="Explain what needs correcting, if rejected"/></label>
    {adminSubs.length===0?<p className="muted">No task submissions to review.</p>:adminSubs.map(s=><div className="submission-row" key={s.id}><span><b>{s.tasks?.title||"Task"}</b><small>{s.user_id} · {s.status}</small><small>Proof: {s.proof_text||"Not provided"}</small>{s.review_note&&<small>Previous note: {s.review_note}</small>}</span><span className="review-actions"><button disabled={s.status==="approved"} onClick={()=>review(s.id,"approved")}>Approve</button><button disabled={s.status==="rejected"} onClick={()=>review(s.id,"rejected")}>Reject</button></span></div>)}
   </div>}
  </section>{msg&&<p className="feedback task-feedback">{msg}</p>}
 </main>;
}