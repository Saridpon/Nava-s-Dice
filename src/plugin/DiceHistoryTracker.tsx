import OBR from "@owlbear-rodeo/sdk";
import { useEffect, useMemo, useState } from "react";
import {
  Dialog, DialogTitle, DialogContent, DialogActions, Button, IconButton,
  Stack, Typography, TextField, Chip, FormControl, InputLabel, Select,
  MenuItem, Box, Divider, Tooltip
} from "@mui/material";
import HistoryIcon from "@mui/icons-material/HistoryRounded";
import StarIcon from "@mui/icons-material/StarRounded";
import StarBorderIcon from "@mui/icons-material/StarBorderRounded";
import FileDownloadIcon from "@mui/icons-material/FileDownloadRounded";
import RestartAltIcon from "@mui/icons-material/RestartAltRounded";
import DeleteSweepIcon from "@mui/icons-material/DeleteSweepRounded";
import SyncIcon from "@mui/icons-material/SyncRounded";
import { useDiceRollStore } from "../dice/store";
import { getDieFromDice } from "../helpers/getDieFromDice";
import { getCombinedDiceValue, getRepeatedDiceValues } from "../helpers/getCombinedDiceValue";
import { getPluginId } from "./getPluginId";

 type RollEntry = {
  id: string; playerId: string; playerName: string; notation: string;
  dice: { type: string; value: number }[]; modifier: number; total: number;
  timestamp: number; highlighted: boolean; highlightColor: string; note: string; results?: number[];
  sessionId: string;
};
 type Session = { id: string; startedAt: number; rolls: RollEntry[] };
 type HistoryData = { sessions: Session[]; activeSessionId: string };
 const SYNC_CHANNEL = getPluginId("history-sync");
 const emptyData = (): HistoryData => {
  const id = `session-${Date.now()}`;
  return { activeSessionId: id, sessions: [{ id, startedAt: Date.now(), rolls: [] }] };
 };

function notationFor(roll: any, dice: {type:string;value:number}[]) {
  const groups: Record<string, number> = {};
  for (const die of dice) groups[die.type] = (groups[die.type] || 0) + 1;
  const diceText = Object.entries(groups).map(([type,count]) => `${count}${type.toLowerCase()}`).join(" + ");
  const bonus = Number(roll?.bonus || 0);
  const repeat = Number(roll?.repeat || 1);
  return `${repeat > 1 ? `${repeat} × ` : ""}${diceText || "Dice"}${bonus ? ` ${bonus > 0 ? "+" : "-"} ${Math.abs(bonus)}` : ""}`;
}

export function DiceHistoryTracker() {
 const [open,setOpen] = useState(false);
 const [data,setData] = useState<HistoryData>(emptyData);
 const [filter,setFilter] = useState("all");
 const [selectedSessionId,setSelectedSessionId] = useState("");
 const [search,setSearch] = useState("");
 const [ready,setReady] = useState(false);
 const [busy,setBusy] = useState(false);
 const [roomId,setRoomId] = useState("");
 const [error,setError] = useState("");
 const storageKey = roomId ? `${getPluginId("browser-history")}:${roomId}` : "";
 const saveLocal = (next: HistoryData) => { if (storageKey) localStorage.setItem(storageKey, JSON.stringify(next)); setData(next); };

 useEffect(() => {
  let alive = true;
  OBR.onReady(async () => {
   try {
    const id = OBR.room.id;
    if (!alive) return;
    setRoomId(id);
    const stored = localStorage.getItem(`${getPluginId("browser-history")}:${id}`);
    setData(stored ? JSON.parse(stored) as HistoryData : emptyData());
    setReady(true);
   } catch (e) { setError("Unable to load room history"); }
  });
  return () => { alive = false; };
 },[]);

 useEffect(() => {
  if (!ready) return;
  const broadcast = (OBR as any).broadcast;
  if (!broadcast) { setError("History sync needs Owlbear SDK 2.3+."); return; }
  return broadcast.onMessage(SYNC_CHANNEL, (event: any) => {
   const message = event.data;
   if (message?.type === "entry") {
    setData(current => { const sessions = current.sessions.map(s => s.id === message.entry.sessionId && !s.rolls.some(r => r.id === message.entry.id) ? {...s,rolls:[...s.rolls,message.entry]} : s); const next = {...current,sessions}; localStorage.setItem(`${getPluginId("browser-history")}:${roomId}`, JSON.stringify(next)); return next; });
   } else if (message?.type === "clear") { const next = emptyData(); localStorage.setItem(`${getPluginId("browser-history")}:${roomId}`, JSON.stringify(next)); setData(next); }
   else if (message?.type === "sync") { localStorage.setItem(`${getPluginId("browser-history")}:${roomId}`, JSON.stringify(message.data)); setData(message.data); }
  });
 },[ready,roomId]);

 // Each client records only the roll created by its own local Dice instance.
 useEffect(() => {
  if (!ready) return;
  let lastSignature = "";
  return useDiceRollStore.subscribe((state) => {
   const roll = state.roll;
   if (!roll || roll.hidden) return;
   const dice = getDieFromDice(roll);
   if (!dice.length || !dice.every(d => state.rollValues[d.id] !== null && state.rollValues[d.id] !== undefined)) return;
   const signature = `${dice.map(d=>d.id).sort().join(",")}:${dice.map(d=>state.rollValues[d.id]).join(",")}`;
   if (signature === lastSignature) return;
   lastSignature = signature;
   const values: Record<string,number> = {};
   for (const die of dice) values[die.id] = Number(state.rollValues[die.id]);
   const dieResults = dice.map(d => ({ type: d.type, value: values[d.id] === 0 && d.type === "D10" ? 10 : values[d.id] }));
   const results = getRepeatedDiceValues(roll, values) || undefined;
   const total = results ? results.reduce((sum, value) => sum + value, 0) : getCombinedDiceValue(roll, values);
   if (total === null) return;
   void (async () => {
    try {
     const [playerId,playerName] = await Promise.all([OBR.player.getId(), OBR.player.getName()]);
     const current = data;
     const session = current.sessions.find(s => s.id === current.activeSessionId) || current.sessions[current.sessions.length-1];
     const entry: RollEntry = {
      id: `${playerId}-${dice.map(d=>d.id).join("-")}`, playerId, playerName,
      notation: notationFor(roll,dieResults), dice: dieResults,
      modifier: Number(roll.bonus || 0), total, timestamp: Date.now(),
      highlighted: false, highlightColor: "#f6c453", note: "", results, sessionId: session.id
     };
     if (session.rolls.some(r=>r.id===entry.id)) return;
     const next = { ...current, sessions: current.sessions.map(s => s.id === session.id ? {...s, rolls:[...s.rolls,entry]} : s) };
     saveLocal(next);
     await (OBR as any).broadcast?.sendMessage(SYNC_CHANNEL, {type:"entry",entry}, {destination:"REMOTE"});
    } catch (e) { console.error("Dice History: failed to save roll",e); }
   })();
  });
 },[ready,data,storageKey]);

 const active = data.sessions.find(s=>s.id===(selectedSessionId || data.activeSessionId)) || data.sessions.find(s=>s.id===data.activeSessionId) || data.sessions[data.sessions.length-1];
 const players = useMemo(()=>Array.from(new Set((active?.rolls || []).map(r=>r.playerName))).sort(),[active]);
 const visible = useMemo(()=>[...(active?.rolls || [])].reverse().filter(r=>(filter==="all" || r.playerName===filter) && (`${r.playerName} ${r.notation} ${r.results?.join("|") || r.total} ${r.note}`).toLowerCase().includes(search.toLowerCase())),[active,filter,search]);

 async function updateRoll(id:string, patch:Partial<RollEntry>) {
  setBusy(true); setError("");
  try {
   const current = data;
   const next:HistoryData = {...current,sessions:current.sessions.map(s=>({...s,rolls:s.rolls.map(r=>r.id===id?{...r,...patch}:r)}))};
   saveLocal(next);
  } catch(e) { setError("บันทึกไม่สำเร็จ กรุณาลองอีกครั้ง"); }
  finally { setBusy(false); }
 }
 async function newSession() {
  const ok = window.confirm("เริ่ม Session ใหม่หรือไม่? ประวัติ Session เก่าจะยังถูกเก็บไว้");
  if (!ok) return;
  const id = `session-${Date.now()}`;
  const current = data;
  const next = {...current,activeSessionId:id,sessions:[...current.sessions,{id,startedAt:Date.now(),rolls:[]}]};
  saveLocal(next);
  setSelectedSessionId(id);
 }
 function downloadFile(content:string, type:string, filename:string) {
  const blob = new Blob([content],{type});
  const url = URL.createObjectURL(blob); const a=document.createElement("a"); a.href=url; a.download=filename; a.click(); URL.revokeObjectURL(url);
 }
 function exportJson() { downloadFile(JSON.stringify({roomId,data},null,2),"application/json","dice-history.json"); }
 function exportCsv() {
  const rows = [["Session","Timestamp","Player","Notation","Dice","Total","Highlighted","Note"], ...data.sessions.flatMap(s=>s.rolls.map(r=>[s.id,new Date(r.timestamp).toISOString(),r.playerName,r.notation,r.dice.map(d=>`${d.type}:${d.value}`).join(";"),r.results?.join(" | ") || String(r.total),String(r.highlighted),r.note]))];
  const csv = rows.map(row=>row.map(value=>`"${String(value).replace(/"/g,'""')}"`).join(",")).join("\n");
  downloadFile(csv,"text/csv;charset=utf-8","dice-history.csv");
 }
 async function syncHistory() { await (OBR as any).broadcast?.sendMessage(SYNC_CHANNEL, {type:"sync",data}, {destination:"REMOTE"}); }
 async function clearHistory() { if (!window.confirm("Clear this browser's history? GM can sync an empty history to everyone.")) return; const next=emptyData(); saveLocal(next); await (OBR as any).broadcast?.sendMessage(SYNC_CHANNEL, {type:"clear"}, {destination:"REMOTE"}); }

 return <>
  <Tooltip title="Shared Dice History"><IconButton onClick={()=>setOpen(true)}><HistoryIcon/></IconButton></Tooltip>
  <Dialog open={open} onClose={()=>setOpen(false)} fullWidth maxWidth="sm">
   <DialogTitle sx={{pb:1}}>Shared Dice History</DialogTitle>
   <DialogContent dividers>
    <Stack spacing={1.5}>
     <Stack direction="row" alignItems="center" justifyContent="space-between">
      <Typography variant="caption" color="text.secondary">Room: {roomId || "Loading…"}</Typography>
      <Chip size="small" label={`${active?.rolls.length || 0} rolls`}/>
     </Stack>
     <FormControl size="small" fullWidth>
      <InputLabel>Session</InputLabel>
      <Select value={active?.id || ""} label="Session" onChange={e=>{setSelectedSessionId(e.target.value);setFilter("all");}}>
       {data.sessions.slice().reverse().map(s=><MenuItem key={s.id} value={s.id}>{new Date(s.startedAt).toLocaleString()} {s.id===data.activeSessionId?"(Current)":""}</MenuItem>)}
      </Select>
     </FormControl>
     <Stack direction="row" spacing={1}>
      <FormControl size="small" fullWidth>
       <InputLabel>Player</InputLabel>
       <Select value={filter} label="Player" onChange={e=>setFilter(e.target.value)}>
        <MenuItem value="all">All Players</MenuItem>{players.map(p=><MenuItem key={p} value={p}>{p}</MenuItem>)}
       </Select>
      </FormControl>
      <TextField size="small" fullWidth placeholder="Search rolls or notes" value={search} onChange={e=>setSearch(e.target.value)}/>
     </Stack>
     <Stack direction="row" spacing={1}>
      <Button size="small" startIcon={<RestartAltIcon/>} onClick={newSession}>New Session</Button>
      <Button size="small" startIcon={<FileDownloadIcon/>} onClick={exportJson}>JSON</Button>
      <Button size="small" startIcon={<FileDownloadIcon/>} onClick={exportCsv}>CSV</Button>
      <Button size="small" startIcon={<SyncIcon/>} onClick={syncHistory}>Sync history to everyone</Button>
      <Button size="small" color="error" startIcon={<DeleteSweepIcon/>} onClick={clearHistory}>Clear history</Button>
     </Stack>
     <Divider/>
     <Typography variant="caption" color="text.secondary">Full history is stored in each browser. GM can send its history to everyone currently online.</Typography>
     {visible.map(r=><div key={r.id} style={{
      padding: 10,
      borderRadius: 4,
      border: `1px solid ${r.highlighted ? r.highlightColor : "rgba(0, 0, 0, 0.12)"}`,
      borderLeftWidth: r.highlighted ? 5 : 1,
      backgroundColor: r.highlighted ? `${r.highlightColor}12` : "#fff",
      color: "#000"
     }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between">
       <div>
  <Typography fontWeight={700} sx={{color:"#000"}}>
    {r.playerName}
  </Typography>
  <Typography
    variant="caption"
    color="text.secondary"
    component="div"
    sx={{color:"#555"}}
  >
    {new Date(r.timestamp).toLocaleString()}
  </Typography>
</div>
       <Stack direction="row" alignItems="center">
        <Typography variant="h5" fontWeight={800} sx={{color:"#000"}}>{r.results?.join(" | ") || r.total}</Typography>
        <IconButton size="small" disabled={busy} onClick={()=>updateRoll(r.id,{highlighted:!r.highlighted})}>{r.highlighted?<StarIcon color="warning"/>:<StarBorderIcon/>}</IconButton>
       </Stack>
      </Stack>
      <Typography variant="body2" sx={{color:"#000"}}>{r.notation} · {r.dice.map(d=>`${d.type}:${d.value}`).join(" / ")}</Typography>
      <SharedNoteInput key={`${r.id}-${r.note}`} value={r.note} disabled={busy} onSave={note=>updateRoll(r.id,{note})}/>
     </div>)}
     {visible.length===0 && <Typography color="text.secondary" textAlign="center" py={3}>No rolls found in this session.</Typography>}
     {error && <Typography color="error" variant="caption">{error}</Typography>}
    </Stack>
   </DialogContent>
   <DialogActions><Button onClick={()=>setOpen(false)}>Close</Button></DialogActions>
  </Dialog>
 </>;
}


function SharedNoteInput({value,disabled,onSave}:{value:string;disabled:boolean;onSave:(value:string)=>void}) {
 const [draft,setDraft] = useState(value);
 useEffect(()=>setDraft(value),[value]);
 return <TextField fullWidth size="small" multiline minRows={1} maxRows={3} placeholder="Add a shared note…" inputProps={{maxLength:240}} value={draft} disabled={disabled} onChange={e=>setDraft(e.target.value)} onBlur={()=>{if(draft!==value) onSave(draft);}} sx={{mt:1,"& .MuiInputBase-input":{color:"#000"},"& .MuiInputBase-input::placeholder":{color:"#555",opacity:1}}}/>;
}
