import { ChangeEvent, PointerEvent as ReactPointerEvent, SyntheticEvent, useMemo, useRef, useState } from "react";
import OBR from "@owlbear-rodeo/sdk";
import {
  Box, Button, Checkbox, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Divider,
  FormControlLabel, IconButton, Paper, Stack, Tab, Tabs, TextField, Tooltip, Typography
} from "@mui/material";
import PersonIcon from "@mui/icons-material/PersonRounded";
import CasinoIcon from "@mui/icons-material/CasinoRounded";
import UploadIcon from "@mui/icons-material/UploadRounded";
import DownloadIcon from "@mui/icons-material/DownloadRounded";
import AddIcon from "@mui/icons-material/AddRounded";
import DeleteIcon from "@mui/icons-material/DeleteOutlineRounded";
import StarIcon from "@mui/icons-material/StarRounded";
import StarBorderIcon from "@mui/icons-material/StarBorderRounded";
import ZoomInIcon from "@mui/icons-material/ZoomInRounded";
import ZoomOutIcon from "@mui/icons-material/ZoomOutRounded";
import CloseIcon from "@mui/icons-material/CloseRounded";
import PlayArrowIcon from "@mui/icons-material/PlayArrowRounded";
import EditIcon from "@mui/icons-material/EditRounded";
import { Advantage, useDiceControlsStore, getDiceToRoll } from "./store";
import { useDiceRollStore } from "../dice/store";
import { importCharacterFile } from "../characters/import";
import { ABILITIES, ABILITY_NAMES, AbilityKey, AttackEntry, CharacterPreset, CustomRoll } from "../characters/types";
import { parseDiceFormula } from "../characters/formula";
import { getPluginId } from "../plugin/getPluginId";

const CHARACTER_KEY = "dice-history-track.characters.v1";
const ROLLS_KEY = "dice-history-track.custom-rolls.v1";
const WINDOW_KEY = "dice-history-track.window.v1";
const CHARACTER_MODAL_ID = getPluginId("character-tools");
const emptyAbilities = () => ({ STR:{score:10,modifier:0},DEX:{score:10,modifier:0},CON:{score:10,modifier:0},INT:{score:10,modifier:0},WIS:{score:10,modifier:0},CHA:{score:10,modifier:0} });
const newCharacter = (): CharacterPreset => ({ id:`character-${Date.now()}`, name:"New Character", className:"", level:1, proficiencyBonus:2, abilities:emptyAbilities(), savingThrows:Object.fromEntries(ABILITIES.map(a=>[a,{bonus:0,proficient:false}])) as CharacterPreset["savingThrows"], skills:[], attacks:[] });
const readStorage = <T,>(key:string, fallback:T):T => { try { const raw=localStorage.getItem(key); return raw ? JSON.parse(raw) as T : fallback; } catch { return fallback; } };
function DraggablePaper(props:any) {
  const [offset,setOffset]=useState({x:0,y:0}); const drag=useRef<{x:number;y:number;ox:number;oy:number}|null>(null);
  function down(e:ReactPointerEvent<HTMLDivElement>) { if (!(e.target as HTMLElement).closest("[data-drag-handle=\"true\"]") || (e.target as HTMLElement).closest("button,input")) return; drag.current={x:e.clientX,y:e.clientY,ox:offset.x,oy:offset.y}; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); }
  function move(e:ReactPointerEvent<HTMLDivElement>) { if(drag.current) setOffset({x:drag.current.ox+e.clientX-drag.current.x,y:drag.current.oy+e.clientY-drag.current.y}); }
  function up(){drag.current=null;}
  return <Paper {...props} onPointerDown={down} onPointerMove={move} onPointerUp={up} sx={{...props.sx,position:"relative",left:offset.x,top:offset.y,resize:"both",overflow:"auto",width:"min(720px, 94vw)",height:"min(780px, 88vh)",maxWidth:"none",m:1}}/>;
}

export function CharacterTools({ standalone = false }: { standalone?: boolean }) {
  const [open,setOpen]=useState(standalone); const [tab,setTab]=useState(0); const [characters,setCharacters]=useState<CharacterPreset[]>(()=>readStorage(CHARACTER_KEY,[]));
  const [selectedId,setSelectedId]=useState(""); const [rolls,setRolls]=useState<CustomRoll[]>(()=>readStorage(ROLLS_KEY,[]));
  const [zoom,setZoom]=useState(()=>readStorage<number>(WINDOW_KEY,1)); const [error,setError]=useState(""); const [editingRoll,setEditingRoll]=useState("");
  const [rollName,setRollName]=useState(""); const [rollFormula,setRollFormula]=useState("1d20+0"); const [rollIcon,setRollIcon]=useState("🎲"); const [rollAdvantage,setRollAdvantage]=useState<Advantage>(null); const [rollRepeat,setRollRepeat]=useState(1);
  const [rollCharacterId,setRollCharacterId]=useState("");
  const fileRef=useRef<HTMLInputElement>(null);
  const selected=characters.find(c=>c.id===selectedId) || characters[0];
  const setCount=useDiceControlsStore(s=>s.changeDieCount); const resetCounts=useDiceControlsStore(s=>s.resetDiceCounts);
  const diceSet=useDiceControlsStore(s=>s.diceSet); const diceById=useDiceControlsStore(s=>s.diceById);
  const setBonus=useDiceControlsStore(s=>s.setDiceBonus); const setAdvantage=useDiceControlsStore(s=>s.setDiceAdvantage);
  const startRoll=useDiceRollStore(s=>s.startRoll); const clearRoll=useDiceRollStore(s=>s.clearRoll);
  const saveCharacters=(next:CharacterPreset[])=>{setCharacters(next);localStorage.setItem(CHARACTER_KEY,JSON.stringify(next));};
  const saveRolls=(next:CustomRoll[])=>{setRolls(next);localStorage.setItem(ROLLS_KEY,JSON.stringify(next));};
  const ownerOf = (roll:CustomRoll) => roll.characterId ?? characters.find(c=>roll.id.startsWith(`${c.id}-`))?.id ?? "";
  const sortedRolls=useMemo(()=>rolls.filter(r=>!ownerOf(r)||ownerOf(r)===selected?.id).sort((a,b)=>Number(b.favorite)-Number(a.favorite)),[rolls,characters,selected?.id]);

  async function openCharacterWindow() {
    if (OBR.isAvailable) {
      try {
        // Owlbear constrains popovers to its window's margin. Anchor beyond the
        // bottom-right edge so that constraint places the panel at that edge,
        // without relying on the scene viewport's dimensions or origin.
        // Fetch the current HTML on each open: GitHub Pages can otherwise serve
        // cached HTML that references hashed assets removed by a newer deploy.
        await OBR.popover.open({ id: CHARACTER_MODAL_ID, url: `${import.meta.env.BASE_URL}character.html?v=${Date.now()}`, width: 320, height: 325, anchorReference: "POSITION", anchorPosition: { left: 100000, top: 100000 }, transformOrigin: { horizontal: "RIGHT", vertical: "BOTTOM" }, marginThreshold: 16, disableClickAway: true });
      } catch {
        setError("Could not open Character & Quick Rolls.");
      }
    } else {
      setOpen(true);
    }
  }
  function closeCharacterWindow() {
    if (standalone) {
      if (OBR.isAvailable) void OBR.popover.close(CHARACTER_MODAL_ID);
      else window.close();
    } else {
      setOpen(false);
    }
  }

  function selectFormula(formula:string,auto=false, rollAdvantage:Advantage=null, rollRepeat=1) {
    if (standalone && window.BroadcastChannel) {
      const channel = new BroadcastChannel(getPluginId("character-rolls"));
      channel.postMessage({ formula, auto, advantage: rollAdvantage, repeat: rollRepeat });
      channel.close();
      setError("");
      return;
    }
    try {
      const parsed=parseDiceFormula(formula); const counts:Record<string,number>={};
      for(const die of diceSet.dice) counts[die.id]=0;
      Object.entries(parsed.counts).forEach(([type,count])=>{const die=diceSet.dice.find(item=>item.type===type);if(die)counts[die.id]=count;});
      resetCounts(); Object.entries(counts).forEach(([id,count])=>setCount(id,count)); setBonus(parsed.bonus); setAdvantage(rollAdvantage); clearRoll();
      if(auto) { const dice=getDiceToRoll(counts,rollAdvantage,diceById); startRoll({dice,bonus:parsed.bonus,hidden:false}); }
      setError("");
    } catch(e) { setError(e instanceof Error?e.message:"Invalid dice formula"); }
  }
  function addRoll(name:string,formula:string,category:CustomRoll["category"],icon="🎲") {
    if(!formula) return; try { parseDiceFormula(formula); } catch(e) { setError(e instanceof Error?e.message:"Invalid formula"); return; }
    const item:CustomRoll={id:`roll-${Date.now()}-${Math.random().toString(36).slice(2,7)}`,name,formula,icon,favorite:false,category,characterId:selected?.id,advantage:rollAdvantage,repeat:rollRepeat};
    saveRolls([...rolls,item]);
  }
  function addAttackRolls(character:CharacterPreset, baseRolls:CustomRoll[]=rolls) {
    const generated:CustomRoll[]=[];
    character.attacks.forEach((attack:AttackEntry)=>{
      generated.push({id:`${character.id}-${attack.name}-attack`,name:`${attack.name} · Attack`,formula:`1d20${attack.attackBonus>=0?"+":""}${attack.attackBonus}`,icon:"⚔️",favorite:false,category:"attack"});
      if(/[dD](4|6|8|10|12|20|100)/.test(attack.damage)) generated.push({id:`${character.id}-${attack.name}-damage`,name:`${attack.name} · Damage`,formula:attack.damage,icon:"💥",favorite:false,category:"damage"});
    });
    const byId=new Map(baseRolls.map(r=>[r.id,r])); generated.forEach(r=>byId.set(r.id,r)); saveRolls(Array.from(byId.values()));
  }
  async function handleImport(e:ChangeEvent<HTMLInputElement>) {
    const file=e.target.files?.[0]; if(!file)return; setError("");
    try { const character=await importCharacterFile(file); saveCharacters([...characters,character]); setSelectedId(character.id); addAttackRolls(character); setTab(0); }
    catch(err) { setError(err instanceof Error?err.message:"Could not import character file"); }
    finally { e.target.value=""; }
  }
  function exportCharacter(character:CharacterPreset) {
    const blob=new Blob([JSON.stringify({schema:"dice-history-character-v1",character},null,2)],{type:"application/json"});
    const url=URL.createObjectURL(blob); const a=document.createElement("a");a.href=url;a.download=`${character.name.replace(/[^a-z0-9-_]+/gi,"-")}.json`;a.click();URL.revokeObjectURL(url);
  }
  function updateCharacter(patch:Partial<CharacterPreset>) { if(!selected)return; saveCharacters(characters.map(c=>c.id===selected.id?{...c,...patch}:c)); }
  function updateAbility(key:AbilityKey,field:"score"|"modifier",raw:string) { if(!selected)return; const n=Number(raw); if(!Number.isFinite(n))return; const ability={...selected.abilities[key],[field]:n}; if(field==="score") ability.modifier=Math.floor((n-10)/2); updateCharacter({abilities:{...selected.abilities,[key]:ability}}); }
  function quickRollsForCharacter(character:CharacterPreset) {
    const next:CustomRoll[]=[];
    const initiative = character.initiativeBonus ?? character.abilities.DEX.modifier;
    next.push({id:`${character.id}-initiative`,name:"Initiative",formula:`1d20${initiative>=0?"+":""}${initiative}`,icon:"⚡",favorite:false,category:"ability"});
    (character.spellAttacks || []).forEach((spell, i) => next.push({id:`${character.id}-spell-attack-${i}`,name:`${spell.name} · Spell Attack`,formula:`1d20${spell.bonus>=0?"+":""}${spell.bonus}`,icon:"✨",favorite:false,category:"attack"}));
    ABILITIES.forEach(a=>next.push({id:`${character.id}-check-${a}`,name:`${ABILITY_NAMES[a]} Check`,formula:`1d20${character.abilities[a].modifier>=0?"+":""}${character.abilities[a].modifier}`,icon:"🎯",favorite:false,category:"ability"}));
    ABILITIES.forEach(a=>next.push({id:`${character.id}-save-${a}`,name:`${ABILITY_NAMES[a]} Save`,formula:`1d20${character.savingThrows[a].bonus>=0?"+":""}${character.savingThrows[a].bonus}`,icon:"🛡️",favorite:false,category:"save"}));
    character.skills.forEach(s=>next.push({id:`${character.id}-skill-${s.name}`,name:s.name,formula:`1d20${s.bonus>=0?"+":""}${s.bonus}`,icon:"✨",favorite:false,category:"skill"}));
    const map=new Map(rolls.map(r=>[r.id,r])); next.forEach(r=>map.set(r.id,r)); addAttackRolls(character,Array.from(map.values()));
  }
  return <>
    {!standalone && <Tooltip title={error || "Open Character & Quick Rolls"}><IconButton onClick={openCharacterWindow} size="large"><PersonIcon/></IconButton></Tooltip>}
    <Dialog open={open} onClose={closeCharacterWindow} PaperComponent={standalone ? undefined : DraggablePaper} fullScreen={standalone} maxWidth={false} fullWidth={false} hideBackdrop={standalone}>
      <DialogTitle data-drag-handle="true" sx={{cursor:standalone ? "default" : "move",display:"flex",alignItems:"center",gap:1,pb:1}}>
        <PersonIcon/><div style={{flex:1,minWidth:0}}><Typography fontWeight={700}>Character & Quick Rolls</Typography></div>
        <Tooltip title="Zoom out"><IconButton size="small" onClick={()=>{const z=Math.max(.7,Math.round((zoom-.1)*10)/10);setZoom(z);localStorage.setItem(WINDOW_KEY,JSON.stringify(z));}}><ZoomOutIcon/></IconButton></Tooltip>
        <Chip size="small" label={`${Math.round(zoom*100)}%`}/>
        <Tooltip title="Zoom in"><IconButton size="small" onClick={()=>{const z=Math.min(1.5,Math.round((zoom+.1)*10)/10);setZoom(z);localStorage.setItem(WINDOW_KEY,JSON.stringify(z));}}><ZoomInIcon/></IconButton></Tooltip>
        <IconButton onClick={closeCharacterWindow} size="small"><CloseIcon/></IconButton>
      </DialogTitle>
      <Divider/>
      <DialogContent sx={{p:1.5,overflow:"auto"}}>
        <div style={{transform:`scale(${zoom})`,transformOrigin:"top left",width:`${100/zoom}%`}}>
          <Tabs value={tab} onChange={(_: SyntheticEvent, v: number)=>setTab(v)} variant="fullWidth"><Tab icon={<PersonIcon/>} iconPosition="start" label="Characters"/><Tab icon={<CasinoIcon/>} iconPosition="start" label="Quick Rolls"/></Tabs>
          {tab===0 && <Stack spacing={1.5} sx={{pt:1.5}}>
            <Stack direction="row" spacing={1} alignItems="center">
              <TextField select SelectProps={{native:true}} size="small" fullWidth label="Active character" value={selected?.id||""} onChange={e=>setSelectedId(e.target.value)}>
                <option value="">No character selected</option>{characters.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
              </TextField>
              <Tooltip title="Create character"><IconButton onClick={()=>{const c=newCharacter();saveCharacters([...characters,c]);setSelectedId(c.id);}}><AddIcon/></IconButton></Tooltip>
              <Tooltip title="Import D&D Beyond PDF / XLSX / CSV / JSON"><IconButton onClick={()=>fileRef.current?.click()}><UploadIcon/></IconButton></Tooltip>
              <input ref={fileRef} hidden type="file" accept=".pdf,.xlsx,.csv,.json" onChange={handleImport}/>
              {selected&&<Tooltip title="Export character JSON"><IconButton onClick={()=>exportCharacter(selected)}><DownloadIcon/></IconButton></Tooltip>}
            </Stack>
            {selected ? <>
              <Stack direction="row" spacing={1}><TextField size="small" fullWidth label="Character name" value={selected.name} onChange={e=>updateCharacter({name:e.target.value})}/><TextField size="small" label="Class / subclass" value={selected.className} onChange={e=>updateCharacter({className:e.target.value})}/><TextField size="small" type="number" label="Level" sx={{width:90}} value={selected.level} onChange={e=>updateCharacter({level:Number(e.target.value)})}/></Stack>
              <Stack direction="row" spacing={1} alignItems="center"><TextField size="small" type="number" label="Prof. bonus" sx={{width:115}} value={selected.proficiencyBonus} onChange={e=>updateCharacter({proficiencyBonus:Number(e.target.value)})}/><Button size="small" onClick={()=>quickRollsForCharacter(selected)}>Generate quick rolls</Button><Button size="small" color="error" startIcon={<DeleteIcon/>} onClick={()=>{saveCharacters(characters.filter(c=>c.id!==selected.id));saveRolls(rolls.filter(r=>!(r.id.startsWith(`${selected.id}-`) && ownerOf(r)===selected.id)).map(r=>r.characterId===selected.id?{...r,characterId:""}:r));setSelectedId("");}}>Delete</Button></Stack>
              <TextField size="small" type="number" label="Initiative bonus" value={selected.initiativeBonus ?? selected.abilities.DEX.modifier} onChange={e=>updateCharacter({initiativeBonus:Number(e.target.value)})} helperText="Defaults to Dexterity modifier until edited." sx={{width:180}} />
              <Typography variant="subtitle2">Spell attack bonuses</Typography>
              {(selected.spellAttacks || []).map((spell, i) => <Stack key={i} direction="row" spacing={1}><TextField size="small" label="Spellcasting class" value={spell.name} onChange={e=>updateCharacter({spellAttacks:(selected.spellAttacks || []).map((item,j)=>i===j?{...item,name:e.target.value}:item)})}/><TextField size="small" type="number" label="Spell attack bonus" value={spell.bonus} onChange={e=>updateCharacter({spellAttacks:(selected.spellAttacks || []).map((item,j)=>i===j?{...item,bonus:Number(e.target.value)}:item)})}/><IconButton aria-label="Remove spell attack" onClick={()=>updateCharacter({spellAttacks:(selected.spellAttacks || []).filter((_,j)=>i!==j)})}><DeleteIcon/></IconButton></Stack>)}
              <Button size="small" startIcon={<AddIcon/>} onClick={()=>updateCharacter({spellAttacks:[...(selected.spellAttacks || []),{name:"Spell",bonus:0}]})}>Add spell attack bonus</Button>
              <Typography variant="subtitle2">Ability Scores & Saving Throws</Typography>
              <div style={{display:"grid",gridTemplateColumns:"repeat(3,minmax(0,1fr))",gap:8}}>{ABILITIES.map(a=><Paper key={a} variant="outlined" sx={{p:1}}><Typography fontWeight={700}>{a}</Typography><TextField size="small" type="number" label="Score" value={selected.abilities[a].score} onChange={e=>updateAbility(a,"score",e.target.value)} fullWidth/><Typography variant="caption">Modifier {selected.abilities[a].modifier>=0?"+":""}{selected.abilities[a].modifier}</Typography><TextField size="small" type="number" label="Save bonus" value={selected.savingThrows[a].bonus} onChange={e=>{const bonus=Number(e.target.value);updateCharacter({savingThrows:{...selected.savingThrows,[a]:{...selected.savingThrows[a],bonus}}});}} fullWidth sx={{mt:.5}}/><FormControlLabel sx={{mt:-.5}} control={<Checkbox size="small" checked={selected.savingThrows[a].proficient} onChange={e=>updateCharacter({savingThrows:{...selected.savingThrows,[a]:{...selected.savingThrows[a],proficient:e.target.checked}}})}/>} label={<Typography variant="caption">Save proficiency</Typography>}/></Paper>)}</div>
              <Typography variant="subtitle2">Skills</Typography>
              <Stack spacing={.5}>{selected.skills.map((skill,i)=><Stack key={`${skill.name}-${i}`} direction="row" spacing={1} alignItems="center"><Typography sx={{flex:1}} variant="body2">{skill.name}</Typography><TextField select size="small" sx={{width:85}} value={skill.ability} onChange={e=>{const skills=selected.skills.map((s,j)=>j===i?{...s,ability:e.target.value as AbilityKey}:s);updateCharacter({skills});}} SelectProps={{native:true}}>{ABILITIES.map(a=><option key={a} value={a}>{a}</option>)}</TextField><TextField size="small" type="number" sx={{width:85}} value={skill.bonus} onChange={e=>{const skills=selected.skills.map((s,j)=>j===i?{...s,bonus:Number(e.target.value)}:s);updateCharacter({skills});}}/><TextField select size="small" sx={{width:125}} value={skill.proficiency} onChange={e=>{const skills=selected.skills.map((s,j)=>j===i?{...s,proficiency:e.target.value as "none"|"proficient"|"expertise"}:s);updateCharacter({skills});}} SelectProps={{native:true}}><option value="none">None</option><option value="proficient">Proficient</option><option value="expertise">Expertise</option></TextField></Stack>)}</Stack>
              <Typography variant="subtitle2">Attacks</Typography>
              {selected.attacks.map((attack,i)=><Stack key={`${attack.name}-${i}`} direction="row" spacing={1} alignItems="center"><TextField size="small" label="Attack" sx={{flex:1}} value={attack.name} onChange={e=>updateCharacter({attacks:selected.attacks.map((a,j)=>j===i?{...a,name:e.target.value}:a)})}/><TextField size="small" type="number" label="Bonus" sx={{width:85}} value={attack.attackBonus} onChange={e=>updateCharacter({attacks:selected.attacks.map((a,j)=>j===i?{...a,attackBonus:Number(e.target.value)}:a)})}/><TextField size="small" label="Damage" sx={{width:105}} value={attack.damage} onChange={e=>updateCharacter({attacks:selected.attacks.map((a,j)=>j===i?{...a,damage:e.target.value}:a)})}/><IconButton size="small" onClick={()=>updateCharacter({attacks:selected.attacks.filter((_,j)=>j!==i)})}><DeleteIcon/></IconButton></Stack>)}<Button size="small" startIcon={<AddIcon/>} onClick={()=>updateCharacter({attacks:[...selected.attacks,{name:"New Attack",attackBonus:0,damage:"1d6",damageType:""}]})}>Add attack</Button>
              {selected.importedFrom&&<Typography variant="caption" color="text.secondary">Imported from {selected.importedFrom}. Values are editable; formulas are not recalculated.</Typography>}
            </>:<Typography color="text.secondary" textAlign="center" sx={{py:4}}>Create a character or import an XLSX, CSV or JSON file.</Typography>}
          </Stack>}
          {tab===1 && <Stack spacing={1.5} sx={{pt:1.5}}>
            <TextField select SelectProps={{native:true}} size="small" fullWidth label="Active character" value={selected?.id || ""} onChange={e=>setSelectedId(e.target.value)}>
              <option value="" disabled>No character selected</option>{characters.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
            </TextField>
            <Typography variant="caption" color="text.secondary">Showing rolls for the active character and unassigned rolls. New rolls belong to the active character.</Typography>
            {editingRoll && <TextField select SelectProps={{native:true}} size="small" fullWidth label="Assign edited roll to" value={rollCharacterId} onChange={e=>setRollCharacterId(e.target.value)}><option value="">Unassigned</option>{characters.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</TextField>}
            <Paper variant="outlined" sx={{p:1.25}}><Typography fontWeight={700} gutterBottom>{editingRoll?"Edit custom roll":"Create custom roll"}</Typography><Stack direction="row" spacing={1}><TextField size="small" label="Name" value={rollName} onChange={e=>setRollName(e.target.value)} fullWidth/><TextField size="small" label="Icon" value={rollIcon} onChange={e=>setRollIcon(e.target.value)} sx={{width:80}}/></Stack><Stack direction="row" spacing={1} sx={{mt:1}}><TextField size="small" label="Formula" value={rollFormula} onChange={e=>setRollFormula(e.target.value)} fullWidth helperText="Example: 1d20+6, 2d6+3"/><TextField select SelectProps={{native:true}} size="small" label="Roll" value={rollAdvantage || "NORMAL"} onChange={e=>setRollAdvantage(e.target.value === "NORMAL" ? null : e.target.value as Advantage)} sx={{width:120}}><option value="NORMAL">Normal</option><option value="ADVANTAGE">Adv</option><option value="DISADVANTAGE">Dis</option></TextField><TextField size="small" type="number" label="Repeat" value={rollRepeat} inputProps={{min:1,max:20}} onChange={e=>setRollRepeat(Math.max(1,Math.min(20,Number(e.target.value)||1)))} sx={{width:90}}/><Button variant="contained" onClick={()=>{if(editingRoll){try{parseDiceFormula(rollFormula);saveRolls(rolls.map(r=>r.id===editingRoll?{...r,name:rollName||"Custom Roll",formula:rollFormula,icon:rollIcon,characterId:rollCharacterId,advantage:rollAdvantage,repeat:rollRepeat}:r));setEditingRoll("");setRollName("");}catch(e){setError(e instanceof Error?e.message:"Invalid formula");}}else{addRoll(rollName||"Custom Roll",rollFormula,"custom",rollIcon);setRollName("");}}}>{editingRoll?"Save":"Add"}</Button></Stack></Paper>
            <Stack direction="row" justifyContent="space-between" alignItems="center"><Typography variant="subtitle2">Saved rolls</Typography><Typography variant="caption" color="text.secondary">Favourites appear first</Typography></Stack>
            {sortedRolls.map(roll=><Paper key={roll.id} variant="outlined" sx={{p:1}}><Stack direction="row" alignItems="center" spacing={1}><Typography fontSize="1.2rem">{roll.icon}</Typography><div style={{flex:1,minWidth:0}}><Typography fontWeight={600} noWrap>{roll.name}</Typography><Typography variant="caption" color="text.secondary">{roll.formula} · {roll.category}{roll.advantage?` · ${roll.advantage === "ADVANTAGE" ? "Adv" : "Dis"}`:""}{(roll.repeat||1)>1?` · ×${roll.repeat}`:""}</Typography></div><Tooltip title="Select formula"><IconButton size="small" onClick={()=>selectFormula(roll.formula,false,roll.advantage||null,roll.repeat||1)}><CasinoIcon/></IconButton></Tooltip><Tooltip title="Roll now"><IconButton size="small" color="primary" onClick={()=>selectFormula(roll.formula,true,roll.advantage||null,roll.repeat||1)}><PlayArrowIcon/></IconButton></Tooltip><Tooltip title="Favourite"><IconButton size="small" onClick={()=>saveRolls(rolls.map(r=>r.id===roll.id?{...r,favorite:!r.favorite}:r))}>{roll.favorite?<StarIcon color="warning"/>:<StarBorderIcon/>}</IconButton></Tooltip><Tooltip title="Edit"><IconButton size="small" onClick={()=>{setEditingRoll(roll.id);setRollName(roll.name);setRollFormula(roll.formula);setRollIcon(roll.icon);setRollCharacterId(ownerOf(roll));setRollAdvantage(roll.advantage||null);setRollRepeat(roll.repeat||1);}}><EditIcon/></IconButton></Tooltip><Tooltip title="Delete"><IconButton size="small" onClick={()=>saveRolls(rolls.filter(r=>r.id!==roll.id))}><DeleteIcon/></IconButton></Tooltip></Stack></Paper>)}
            {sortedRolls.length===0&&<Typography color="text.secondary" textAlign="center" sx={{py:3}}>No saved rolls yet. Create one above or generate rolls from a character.</Typography>}
          </Stack>}
          {error&&<Typography color="error" variant="caption" sx={{display:"block",mt:1}}>{error}</Typography>}
        </div>
      </DialogContent>
      <DialogActions><Typography variant="caption" color="text.secondary" sx={{mr:"auto"}}>Presets and custom rolls are saved in this browser.</Typography><Button onClick={closeCharacterWindow}>Close</Button></DialogActions>
    </Dialog>
  </>;
}
