"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";

type Profile = { user_id: string; full_name: string; phone: string; referral_code: string; role: string; reward_status: string; reward_amount: number | null; reward_note: string | null };
type Campaign = { id: string; title: string; description: string; prize_label: string; status: string; verification_days: number };
type Participant = Profile & { visit_count?: number };

const money = (n: number | null) => n == null ? "Pending review" : new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(n);
const statusLabel = (s: string) => ({ not_eligible: "Not yet eligible", under_review: "Under review", approved: "Approved", rejected: "Not approved", paid: "Reward sent" }[s] || s);

export default function Home() {
  const [session, setSession] = useState<any>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [visits, setVisits] = useState(0);
  const [mode, setMode] = useState<"signup" | "login">("signup");
  const [form, setForm] = useState({ full_name: "", phone: "", email: "", password: "" });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [adminRows, setAdminRows] = useState<Participant[]>([]);
  const [adminCampaigns, setAdminCampaigns] = useState<Campaign[]>([]);
  const [adminVisits, setAdminVisits] = useState(0);
  const [rewardInputs, setRewardInputs] = useState<Record<string, string>>({});
  const [showAdmin, setShowAdmin] = useState(false);

  const referralUrl = useMemo(() => profile && typeof window !== "undefined" ? `${window.location.origin}/?ref=${profile.referral_code}` : "", [profile]);

  const loadUser = useCallback(async (userId: string) => {
    if (!supabase) return;
    const [{ data: p }, { data: c }] = await Promise.all([
      supabase.from("profiles").select("*").eq("user_id", userId).maybeSingle(),
      supabase.from("campaigns").select("*").eq("status", "active").order("created_at", { ascending: false }).limit(1).maybeSingle()
    ]);
    setProfile(p as Profile | null);
    setCampaign(c as Campaign | null);
    const { count } = await supabase.from("referral_visits").select("*", { count: "exact", head: true }).eq("referrer_id", userId);
    setVisits(count || 0);
  }, []);

  const loadAdmin = useCallback(async () => {
    if (!supabase) return;
    const [{ data: people }, { data: campaignRows }, { count }] = await Promise.all([
      supabase.from("profiles").select("*").order("created_at", { ascending: false }),
      supabase.from("campaigns").select("*").order("created_at", { ascending: false }),
      supabase.from("referral_visits").select("*", { count: "exact", head: true })
    ]);
    const rows = (people || []) as Participant[];
    const counts = await Promise.all(rows.map(async (p) => {
      const { count: total } = await supabase!.from("referral_visits").select("*", { count: "exact", head: true }).eq("referrer_id", p.user_id);
      return { ...p, visit_count: total || 0 };
    }));
    setAdminRows(counts);
    setAdminCampaigns((campaignRows || []) as Campaign[]);
    setAdminVisits(count || 0);
  }, []);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      if (data.session?.user) loadUser(data.session.user.id);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      if (next?.user) loadUser(next.user.id);
      else { setProfile(null); setVisits(0); }
    });
    return () => listener.subscription.unsubscribe();
  }, [loadUser]);

  useEffect(() => {
    if (!supabase || typeof window === "undefined") return;
    const code = new URLSearchParams(window.location.search).get("ref");
    if (!code) return;
    let visitor = localStorage.getItem("ads-giveaway-visitor");
    if (!visitor) { visitor = crypto.randomUUID(); localStorage.setItem("ads-giveaway-visitor", visitor); }
    supabase.rpc("record_ads_referral_visit", { p_referral_code: code, p_visitor_key: visitor, p_campaign_id: null });
  }, []);

  useEffect(() => {
    if (profile?.role === "admin" && showAdmin) loadAdmin();
  }, [profile, showAdmin, loadAdmin]);

  async function submitAuth(e: FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    setBusy(true); setMessage("");
    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: form.email, password: form.password,
          options: { data: { full_name: form.full_name.trim(), phone: form.phone.trim() } }
        });
        if (error) throw error;
        if (data.session) setMessage("Your account is ready. Your referral link is being prepared.");
        else setMessage("Check your email to confirm your account, then sign in.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: form.email, password: form.password });
        if (error) throw error;
      }
    } catch (err: any) { setMessage(err.message || "Something went wrong."); }
    finally { setBusy(false); }
  }

  async function signOut() { await supabase?.auth.signOut(); setShowAdmin(false); }
  async function copyLink() {
    if (!referralUrl) return;
    await navigator.clipboard.writeText(referralUrl);
    setMessage("Referral link copied.");
  }
  async function updateReward(p: Participant, status: string) {
    if (!supabase) return;
    const amount = rewardInputs[p.user_id] ? Number(rewardInputs[p.user_id]) : null;
    const { error } = await supabase.from("profiles").update({
      reward_status: status, reward_amount: amount, reviewed_at: new Date().toISOString()
    }).eq("user_id", p.user_id);
    if (error) setMessage(error.message);
    else { setMessage("Participant reward status updated."); loadAdmin(); }
  }
  async function toggleCampaign(c: Campaign) {
    if (!supabase) return;
    const { error } = await supabase.from("campaigns").update({ status: c.status === "active" ? "closed" : "active" }).eq("id", c.id);
    if (error) setMessage(error.message); else loadAdmin();
  }

  if (!supabase) return <main className="center"><section className="notice"><b>Setup required</b><p>Add the Supabase project URL and publishable key as environment variables to start the app.</p><code>NEXT_PUBLIC_SUPABASE_URL</code><code>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code></section></main>;

  return <main>
    <header className="topbar"><a className="brand" href="#"><span className="brandmark">A</span><span>ADS <small>GIVEAWAY</small></span></a><nav><a href="#how">How it works</a><a href="#rewards">Rewards</a>{session ? <button className="navbutton" onClick={signOut}>Sign out</button> : <a className="navbutton" href="#join">Sign in</a>}</nav></header>
    <section className="hero">
      <div className="hero-copy"><div className="eyebrow"><i/> OPEN GIVEAWAY CAMPAIGN</div><h1>A little share.<br/><em>A real chance.</em></h1><p>Join the giveaway, invite people to visit through your personal link, and track your progress. Every entry is reviewed before rewards are approved.</p><div className="hero-actions"><a className="primary" href="#join">{session ? "Open my dashboard" : "Join the giveaway"} <span>↗</span></a><a className="textlink" href="#how">See how it works</a></div><div className="trustline"><span>✓ Free to enter</span><span>✓ Manual verification</span><span>✓ Clear reward status</span></div></div>
      <div className="hero-art"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="ticket"><div className="ticket-top"><span>YOUR NEXT OPPORTUNITY</span><b>✳</b></div><div className="ticket-amount">₦</div><div className="ticket-title">GIVEAWAY<br/>REWARDS</div><div className="ticket-bottom"><span>SHARE • INVITE • TRACK</span><span>ADS / 001</span></div></div><div className="float-tag tag-top">✦ 100% FREE ENTRY</div><div className="float-tag tag-bottom">YOUR LINK. YOUR TRACKING.</div></div>
    </section>
    <section className="stats"><div><strong>₦1k–₦4k</strong><span>Potential cash rewards</span></div><div><strong>5–6 days</strong><span>Manual review period</span></div><div><strong>One link</strong><span>Your personal referral URL</span></div><div><strong>Clear updates</strong><span>Reward status in your account</span></div></section>
    <div className="ad-slot" aria-label="Reserved advertising placement"><span>ADVERTISEMENT SPACE</span><b>Reserved for future ad-network integration</b></div>
    <section className="how section" id="how"><div className="section-head"><div><div className="eyebrow">SIMPLE BY DESIGN</div><h2>How to take part</h2></div><p>No complicated tasks. Create an account, share your link, and keep track of your visits.</p></div><div className="steps"><article><span>01</span><div className="stepicon">＋</div><h3>Create your account</h3><p>Register with your name, email address and phone number.</p></article><article><span>02</span><div className="stepicon">↗</div><h3>Share your link</h3><p>Copy your unique referral link and share it with people you know.</p></article><article><span>03</span><div className="stepicon">◎</div><h3>Track your visits</h3><p>See how many unique visits your referral link has received.</p></article><article><span>04</span><div className="stepicon">✳</div><h3>Wait for review</h3><p>Entries are manually checked over 5–6 days before rewards are approved.</p></article></div></section>
    <section className="reward section" id="rewards"><div className="reward-copy"><div className="eyebrow">THE REWARD POOL</div><h2>Good things<br/>start with a share.</h2><p>Rewards may vary by campaign and can include cash, airtime or selected gifts. The final reward and eligibility are confirmed after manual review.</p><a className="primary" href="#join">Get started <span>↗</span></a></div><div className="reward-panel"><div className="panel-label">CURRENT CAMPAIGN</div><div className="prize">₦1,000 <span>—</span> ₦4,000</div><p>Potential cash reward</p><div className="panel-rule"/><div className="panel-row"><span>Review window</span><b>5–6 days</b></div><div className="panel-row"><span>Entry fee</span><b>Free</b></div><div className="panel-row"><span>Approval</span><b>Manual review</b></div><div className="panel-foot">Reward availability and amount are subject to campaign review.</div></div></section>
    <section className="join section" id="join"><div className="join-intro"><div className="eyebrow">YOUR NEXT STEP</div><h2>{session ? "Your giveaway space." : "Ready to get started?"}</h2><p>{session ? "Your account, referral activity and reward status in one place." : "Create your free account and get your personal referral link."}</p><div className="join-note">No payment required to participate.</div></div>
      {!session ? <form className="auth-card" onSubmit={submitAuth}><div className="auth-tabs"><button type="button" className={mode === "signup" ? "active" : ""} onClick={() => {setMode("signup");setMessage("");}}>Create account</button><button type="button" className={mode === "login" ? "active" : ""} onClick={() => {setMode("login");setMessage("");}}>Sign in</button></div><h3>{mode === "signup" ? "Join the campaign" : "Welcome back"}</h3><p className="muted">{mode === "signup" ? "Enter your details to create an account." : "Sign in to view your referral dashboard."}</p>{mode === "signup" && <><label>Full name<input required value={form.full_name} onChange={e=>setForm({...form,full_name:e.target.value})} placeholder="Your full name"/></label><label>Phone number<input required type="tel" value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})} placeholder="+234..."/></label></>}<label>Email address<input required type="email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})} placeholder="you@example.com"/></label><label>Password<input required type="password" minLength={8} value={form.password} onChange={e=>setForm({...form,password:e.target.value})} placeholder="At least 8 characters"/></label><button className="primary full" disabled={busy}>{busy ? "Please wait..." : mode === "signup" ? "Create my account →" : "Sign in →"}</button>{message && <p className="feedback">{message}</p>}<small className="fineprint">By continuing, you agree to participate fairly and provide accurate details.</small></form> :
      <div className="dashboard"><div className="dash-head"><div><span className="dash-kicker">PARTICIPANT DASHBOARD</span><h3>Hello, {profile?.full_name?.split(" ")[0] || "there"}.</h3></div><span className="status-pill">{statusLabel(profile?.reward_status || "not_eligible")}</span></div><div className="dash-metrics"><div><span>Referral visits</span><strong>{visits}</strong></div><div><span>Reward amount</span><strong>{money(profile?.reward_amount ?? null)}</strong></div><div><span>Review period</span><strong>5–6 days</strong></div></div><div className="referral-box"><span>YOUR PERSONAL REFERRAL LINK</span><div><input readOnly value={referralUrl || "Preparing your link..."}/><button onClick={copyLink}>Copy link</button></div><small>Each unique browser is counted once for your referral link. Visits are not a guarantee of reward approval.</small></div><div className="dash-foot"><b>Reward status</b><span>{statusLabel(profile?.reward_status || "not_eligible")}</span></div>{profile?.reward_note && <p className="muted">{profile.reward_note}</p>}{profile?.role === "admin" && <button className="admin-toggle" onClick={()=>setShowAdmin(!showAdmin)}>{showAdmin ? "Close admin panel" : "Open admin panel"}</button>}{showAdmin && profile?.role === "admin" && <div className="admin-panel"><div className="admin-title"><h3>Admin overview</h3><button onClick={loadAdmin}>Refresh</button></div><div className="dash-metrics"><div><span>Participants</span><strong>{adminRows.length}</strong></div><div><span>Total referral visits</span><strong>{adminVisits}</strong></div></div><h4>Participants & reward review</h4><div className="table-wrap"><table><thead><tr><th>Participant</th><th>Visits</th><th>Status</th><th>Reward (₦)</th><th>Review</th></tr></thead><tbody>{adminRows.filter(p=>p.role!=="admin").map(p=><tr key={p.user_id}><td>{p.full_name}<small>{p.phone}</small></td><td>{p.visit_count}</td><td>{statusLabel(p.reward_status)}</td><td><input className="amount-input" type="number" min="0" placeholder="Amount" value={rewardInputs[p.user_id] || ""} onChange={e=>setRewardInputs({...rewardInputs,[p.user_id]:e.target.value})}/></td><td><div className="review-actions"><button onClick={()=>updateReward(p,"approved")}>Approve</button><button onClick={()=>updateReward(p,"rejected")}>Reject</button><button onClick={()=>updateReward(p,"paid")}>Paid</button></div></td></tr>)}</tbody></table></div><h4>Campaigns</h4>{adminCampaigns.map(c=><div className="campaign-admin" key={c.id}><span><b>{c.title}</b><small>{c.prize_label}</small></span><button onClick={()=>toggleCampaign(c)}>{c.status==="active"?"Close campaign":"Activate campaign"}</button></div>)}</div>}</div>}
    </section>
    <section className="faq section"><div><div className="eyebrow">GOOD TO KNOW</div><h2>Before you join</h2></div><div className="faq-list"><details><summary>Are referral visits the same as approved entries?</summary><p>No. The dashboard counts unique visits. Visits are reviewed manually and do not automatically qualify someone for a reward.</p></details><details><summary>How long does verification take?</summary><p>The manual verification period is 5–6 days. Your dashboard will show the latest reward status.</p></details><details><summary>Are rewards guaranteed?</summary><p>No. Rewards depend on campaign availability and the outcome of the manual review. An approved reward will show in your account.</p></details><details><summary>Will I be charged to join?</summary><p>No. There is no participation fee.</p></details></div></section>
    <footer><a className="brand" href="#"><span className="brandmark">A</span><span>ADS <small>GIVEAWAY</small></span></a><span>Simple participation. Clear tracking. Fair review.</span><span>© {new Date().getFullYear()} Ads Giveaway Platform</span></footer>
  </main>;
}
