"use client";
import {useEffect,useState} from "react";
import {supabase} from "@/lib/supabase";
type Task={id:string;title:string;description:string;platform:string;target_url:string|null;proof_required:boolean};
type Submission={task_id:string;status:string;proof_text:string;review_note:string|null};
export default function Tasks(){
 const [tasks,T]=useState<Task[]>([]);
 const [submitted,S]=useState<Record<string,Submission>>({});
 const [proof,P]=useState<Record<string,string>>({});
 const [msg,M]=useState("");
 const [busy,B]=useState<string|null>(null);
 useEffect(()=>{let live=true;(async()=>{
  if(!supabase)return;
  const {data:{session}}=await supabase.auth.getSession();
  if(!session){location.replace("/login");return;}
  const {data:p}=await supabase.from("profiles").select("onboarding_completed").eq("user_id",session.user.id).maybeSingle();
  if(!p?.onboarding_completed){location.replace("/onboarding");return;}
  const [{data:t,error:taskError},{data:s,error:submissionError}]=await Promise.all([
   supabase.from("tasks").select("id,title,description,platform,target_url,proof_required").eq("is_active",true).order("created_at",{ascending:false}),
   supabase.from("task_submissions").select("task_id,status,proof_text,review_note").eq("user_id",session.user.id)
  ]);
  if(!live)return;
  if(taskError||submissionError){M(taskError?.message||submissionError?.message||"Unable to load tasks.");return;}
  T((t||[]) as Task[]);
  const map:Record<string,Submission>={};(s||[]).forEach((x:any)=>map[x.task_id]=x);S(map);
 })();return()=>{live=false}},[]);
 async function send(t:Task){
  if(!supabase)return;
  const value=(proof[t.id]||"").trim();
  if(t.proof_required&&!value){M("Add your proof or username before submitting.");return;}
  B(t.id);M("");
  const {data:{user}}=await supabase.auth.getUser();
  if(!user){location.replace("/login");return;}
  const {error}=await supabase.from("task_submissions").upsert({task_id:t.id,user_id:user.id,proof_text:value,status:"pending",review_note:null},{onConflict:"task_id,user_id"});
  B(null);
  if(error){M(error.message);return;}
  S(v=>({...v,[t.id]:{task_id:t.id,status:"pending",proof_text:value,review_note:null}}));
  M("Your task has been submitted for review.");
 }
 return <main>
  <header className="topbar"><a className="brand" href="/"><span className="brandmark">A</span><span>AdsUp</span></a><nav><a href="/dashboard">Dashboard</a><a href="/tasks">Tasks</a><button className="navbutton" onClick={()=>supabase?.auth.signOut().then(()=>location.replace("/"))}>Sign out</button></nav></header>
  <section className="page-heading"><div className="eyebrow">YOUR ADSUP ACTIVITIES</div><h1>Available tasks</h1><p className="muted">Complete each task, then submit proof for administrator review.</p></section>
  <section className="task-grid">{tasks.map(t=>{const sub=submitted[t.id];const locked=sub?.status==="pending"||sub?.status==="approved";return <article className="task-card" key={t.id}>
   <div className="task-meta"><span>{t.platform}</span><b>{sub?.status||"Not submitted"}</b></div><h2>{t.title}</h2><p>{t.description}</p>
   {t.target_url&&<a className="textlink" href={t.target_url} target="_blank" rel="noreferrer">Open task link ↗</a>}
   <label>{t.proof_required?"Proof or username":"Optional proof"}<input value={proof[t.id]??sub?.proof_text??""} onChange={e=>P(v=>({...v,[t.id]:e.target.value}))} placeholder="Paste a profile link, screenshot link or username" disabled={locked}/></label>
   {sub?.review_note&&<p className="muted">Administrator note: {sub.review_note}</p>}
   {sub?.status==="rejected"&&<p className="muted">Your submission was rejected. Correct it and submit again.</p>}
   <button className="primary" disabled={locked||busy===t.id} onClick={()=>send(t)}>{busy===t.id?"Submitting...":sub?.status==="rejected"?"Resubmit task":sub?.status==="approved"?"Approved":sub?.status==="pending"?"Awaiting review":"Submit task"}</button>
  </article>})}{tasks.length===0&&<div className="empty-state">No tasks are available right now. Check back later.</div>}</section>
  {msg&&<p className="feedback task-feedback">{msg}</p>}
 </main>;
}