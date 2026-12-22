import React,{useEffect,useMemo,useRef,useState} from 'react';
import { Capacitor, registerPlugin } from '@capacitor/core';
const PilluReminder = registerPlugin('PilluReminder');
const notificationIdFor = value => String(value||Date.now()).split('').reduce((n,ch)=>((n*31)+ch.charCodeAt(0))%2147483000,7);
const NativePillu = {
 async schedule(payload) { return PilluReminder.schedule({...payload,voiceStyle:localStorage.getItem('pillu-voice-style')||'anime-girl'}); },
 async cancel({id}) { return PilluReminder.cancel({id:String(id)}); },
 async requestNotificationPermission(){return PilluReminder.requestNotificationPermission();},
 async requestExactAlarmPermission(){return PilluReminder.requestExactAlarmPermission();},
 async test(payload){return PilluReminder.test({...payload,voiceStyle:localStorage.getItem('pillu-voice-style')||'anime-girl'});},
 async speak({text,voiceStyle}){return PilluReminder.speak({text,voiceStyle});},
 async pickRingtone(){return PilluReminder.pickRingtone();}
};
async function scheduleNativeReminder(title, remindAt, id, voiceMessage='', voiceEnabled=true, soundUri='', repeatType='NONE', soundEnabled=true) {
  if (!Capacitor.isNativePlatform()) return;
  try {
    let companion=null;try{companion=JSON.parse(localStorage.getItem('pillu-companion')||'null')}catch{}
    const spoken=companion?.name ? `${companion.name}: ${voiceMessage||title}` : (voiceMessage||title);
    const displayTitle=companion?.name ? `${companion.name} · ${title}` : title;
    await NativePillu.schedule({ id:String(id||Date.now()), title:displayTitle, at:new Date(remindAt).getTime(), voiceMessage:spoken, voiceEnabled, soundEnabled, soundUri, repeatType });
  }
  catch (e) { console.warn('Native reminder scheduling failed:',e); }
}
async function cancelNativeReminder(id){if(Capacitor.isNativePlatform()&&id!=null){try{await NativePillu.cancel({id:String(id)});}catch(e){console.warn('Native reminder cancel failed:',e);}}}
import {Home,CalendarDays,MessageCircle,Bell,CheckSquare,Mic,Send,Plus,Minus,Trash2,Volume2,Sun,Moon,Settings,StickyNote,PawPrint,Brain,RefreshCw,Wrench,Bookmark,Clipboard,Timer,ExternalLink,Copy,Play,Pause,RotateCcw,ArrowUp} from 'lucide-react';
import './style.css';
const API=import.meta.env.VITE_API_BASE_URL||'';
async function api(path,opts={}){const token=localStorage.getItem('pillu-auth-token');const r=await fetch(API+path,{...opts,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{}),...(opts.headers||{})}});if(r.status===401&&path!=='/api/auth/login'){localStorage.removeItem('pillu-auth-token');window.dispatchEvent(new Event('pillu-auth-expired'));}const body=await r.text();if(!r.ok)throw Error(body||('HTTP '+r.status));if(r.status===204||!body.trim())return null;try{return JSON.parse(body);}catch{throw Error('Server returned invalid JSON (HTTP '+r.status+').');}}
function say(text){
 if(!text)return;
 if(Capacitor.isNativePlatform()){
  PilluReminder.speak({text:String(text),voiceStyle:localStorage.getItem('pillu-voice-style')||'anime-girl'}).catch(err=>console.warn('Native Pillu voice failed:',err));
  return;
 }
 if(!('speechSynthesis'in window))return;
 const synth=window.speechSynthesis;
 synth.cancel();
 const style=localStorage.getItem('pillu-voice-style')||'anime-girl',girl=style==='anime-girl';
 const speak=()=>{
  const u=new SpeechSynthesisUtterance(String(text));u.lang='hi-IN';u.pitch=girl?1.32:.82;u.rate=girl?1.02:.94;
  const voices=synth.getVoices(),genderPattern=girl?/female|woman|girl|zira|heera|samantha|lekha|kalpana/i:/male|man|boy|david|ravi|hemant|madhur/i;
  const hindi=voices.filter(x=>/^hi([-_]|$)/i.test(x.lang)||/hindi|हिन्दी/i.test(x.name));
  u.voice=hindi.find(x=>genderPattern.test(x.name))||hindi[0]||voices.find(x=>genderPattern.test(x.name))||voices.find(x=>/^en-IN/i.test(x.lang))||null;
  synth.speak(u);
 };
 if(synth.getVoices().length)speak();
 else {let done=false;const ready=()=>{if(done)return;done=true;synth.removeEventListener?.('voiceschanged',ready);speak();};synth.addEventListener?.('voiceschanged',ready,{once:true});window.setTimeout(ready,900);}
}
const pad=n=>String(n).padStart(2,'0');
const toLocalDateTimeValue=value=>{const d=new Date(value);if(Number.isNaN(d.getTime()))return '';return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;};
const sortReminders=items=>[...items].sort((a,b)=>new Date(a.remindAt)-new Date(b.remindAt));
function vapidKeyBytes(value){
 const raw=String(value||'').trim().replace(/^["']|["']$/g,'').replace(/\s+/g,'');
 if(!raw||!/^[A-Za-z0-9_-]+$/.test(raw))throw new Error('VAPID public key malformed hai. Backend VAPID_PUBLIC_KEY ko base64url format mein check karein.');
 const base64=raw.replace(/-/g,'+').replace(/_/g,'/');
 let binary;
 try{binary=atob(base64+'='.repeat((4-base64.length%4)%4));}
 catch{throw new Error('VAPID public key decode nahi hui. Backend aur frontend public key match/check karein.');}
 const bytes=Uint8Array.from(binary,ch=>ch.charCodeAt(0));
 if(bytes.length!==65)throw new Error('VAPID public key 65 bytes honi chahiye; received '+bytes.length+'.');
 return bytes;
}
export default function App(){
 const [continuousVoice,CV]=useState(false),[listening,LS]=useState(false),[expression,EX]=useState('idle');
 const [bookmarks,SB]=useState(()=>{try{return JSON.parse(localStorage.getItem('pillu-bookmarks')||'[]')}catch{return []}}),[bookmarkTitle,BT]=useState(''),[bookmarkUrl,BU]=useState('');
 const [clips,SC]=useState(()=>{try{return JSON.parse(localStorage.getItem('pillu-clips')||'[]')}catch{return []}}),[clipText,CT]=useState('');
 const [focusSeconds,FSEC]=useState(25*60),[focusRunning,FRUN]=useState(false),[focusMinutes,FMIN]=useState(25);
 const [installPrompt, setInstallPrompt] = useState(null), [isInstalled, setIsInstalled] = useState(false);
 async function installPillu(){
  if(installPrompt){installPrompt.prompt();const choice=await installPrompt.userChoice;setInstallPrompt(null);if(choice?.outcome==='accepted')N('Pillu AI install ho rahi hai!');}
  else N('Chrome menu (⋮) → Install app ya Add to Home screen select karein.');
 }
 const recognitionRef=useRef(null),continuousRef=useRef(false);
 const firedReminderIds=useRef(new Set());
 const [authenticated,setAuthenticated]=useState(false),[authChecking,setAuthChecking]=useState(true),[loginUser,setLoginUser]=useState(''),[loginPass,setLoginPass]=useState(''),[loginError,setLoginError]=useState(''),[loginBusy,setLoginBusy]=useState(false);
 const [showBackToTop,SET_BACK_TO_TOP]=useState(false),[listSort,setListSort]=useState({tasks:'dateAsc',reminders:'dateAsc',events:'dateAsc',notes:'dateDesc'});
 const [tab,S]=useState('home'),[events,E]=useState([]),[reminders,R]=useState([]),[tasks,T]=useState([]),[messages,M]=useState([]),[input,I]=useState(''),[busy,B]=useState(false),[refreshing,REFRESHING]=useState(false),[notice,N]=useState(''),[month,SM]=useState(new Date()),[selectedCalendarDate,setSelectedCalendarDate]=useState(''),[cardPages,setCardPages]=useState({tasks:1,reminders:1,events:1,notes:1}),[homeWidgets,setHomeWidgets]=useState(()=>{try{return JSON.parse(localStorage.getItem('pillu-home-widgets')||'["tasks","events","reminders","daily"]')}catch{return ['tasks','events','reminders','daily']}}),[eventTitle,ET]=useState(''),[eventAt,EA]=useState(''),[eventCat,EC]=useState('Personal'),[remTitle,RT]=useState(''),[remAt,RA]=useState(''),[taskTitle,TT]=useState(''),[taskDueDate,TDU]=useState(''),[note,NOTE]=useState(localStorage.getItem('pillu-note')||''),[voiceOn,VO]=useState(true),[voiceStyle,VSTYLE]=useState(localStorage.getItem('pillu-voice-style')||'anime-girl'),[notifPermission,NP]=useState(('Notification'in window)?Notification.permission:'unsupported'),[pushStatus,PS]=useState({configured:false,subscriptions:0}),[memories,MM]=useState([]),[memoryText,MT]=useState(''),[plannerNotes,PN]=useState([]),[plannerNoteTitle,PNT]=useState(''),[plannerNoteContent,PNC]=useState(''),[plannerNoteEdit,PNE]=useState(null),[plannerNoteReminderAt,PNRA]=useState(''),[plannerNoteLink,PNL]=useState(''),[plannerReminderLink,PRL]=useState(''),[plannerKind,PK]=useState('task'),[editTaskId,ETI]=useState(null),[editEventId,EEI]=useState(null);
 const [editReminderId,ERI]=useState(null),[remRepeat,RR]=useState('NONE'),[remVoice,RV]=useState(''),[ringtone,RTONE]=useState('chime'),[ringtoneUrl,RURL]=useState(''),[nativeRingtoneUri,NRU]=useState(''),[nativeRingtoneName,NRN]=useState(''),[soundOn,SO]=useState(true),[bluetoothOnly,BTO]=useState(false),[bluetoothDevice,BTD]=useState(null),[bluetoothConnected,BTC]=useState(false);
 const [activeCompanion,setActiveCompanion]=useState(null),[dreamoriaUrl,setDreamoriaUrl]=useState(localStorage.getItem('pillu-dreamoria-url')||'https://dreamoria.onrender.com'),[dreamoriaUsername,setDreamoriaUsername]=useState(localStorage.getItem('pillu-dreamoria-username')||''),[dreamoriaPassword,setDreamoriaPassword]=useState(''),[dreamoriaLoginBusy,setDreamoriaLoginBusy]=useState(false),[dreamoriaCharacters,setDreamoriaCharacters]=useState([]),[selectedDreamoriaCharacter,setSelectedDreamoriaCharacter]=useState(''),[dreamoriaCharacterSearch,setDreamoriaCharacterSearch]=useState(''),[chatHistorySearch,setChatHistorySearch]=useState(''),[dreamoriaBusy,setDreamoriaBusy]=useState(false),[dreamoriaBridgeToken,setDreamoriaBridgeToken]=useState(""),[dreamoriaAlertsEnabled,setDreamoriaAlertsEnabled]=useState(localStorage.getItem('pillu-dreamoria-alerts')!=='false');
 const now=new Date(), todayKey=`${now.getFullYear()}-${pad(now.getMonth()+1)}-${pad(now.getDate())}`;
 useEffect(()=>{if(!window.pilluDesktop?.isElectron)return;window.pilluDesktop.savePreferences({soundOn,voiceOn,voiceStyle,bluetoothOnly,bluetoothConnected,ringtone}).catch(err=>console.warn('Windows notification preferences were not saved:',err));},[soundOn,voiceOn,voiceStyle,bluetoothOnly,bluetoothConnected,ringtone]);
 useEffect(()=>{
  if(!window.pilluDesktop?.isElectron)return;
  window.pilluDesktop.saveDreamoriaPreferences({enabled:authenticated&&!!dreamoriaBridgeToken&&dreamoriaAlertsEnabled,baseUrl:dreamoriaUrl,characterId:selectedDreamoriaCharacter}).catch(err=>console.warn('Dreamoria background preferences were not saved:',err));
 },[authenticated,dreamoriaBridgeToken,dreamoriaAlertsEnabled,dreamoriaUrl,selectedDreamoriaCharacter]);

 useEffect(()=>{
  if(window.pilluDesktop?.isElectron)return;
  if(!authenticated||!dreamoriaBridgeToken||!dreamoriaAlertsEnabled)return;
  let alive=true;let busy=false;let base=dreamoriaUrl.trim();while(base.endsWith('/'))base=base.slice(0,-1);
  const poll=async()=>{
   if(busy||!alive)return;busy=true;
   try{
    const cursorKey='pillu-dreamoria-event-cursor';const savedCursor=localStorage.getItem(cursorKey);
    if(savedCursor===null){
     const latestResponse=await fetch(base+'/api/pillu-bridge/notifications/latest',{credentials:'omit',headers:{Accept:'application/json',Authorization:'Bearer '+dreamoriaBridgeToken}});
     if(latestResponse.status===401)throw new Error('Dreamoria sign-in required.');if(!latestResponse.ok)throw new Error('Dreamoria notification cursor unavailable.');
     const latest=await latestResponse.json();localStorage.setItem(cursorKey,String(Number(latest.latestId)||0));return;
    }
    const afterId=Number(savedCursor||0);
    const response=await fetch(base+'/api/pillu-bridge/notifications?afterId='+afterId,{credentials:'omit',headers:{Accept:'application/json',Authorization:'Bearer '+dreamoriaBridgeToken}});
    if(response.status===401){if(alive)N('Dreamoria bridge session expired. Sign in again in Pillu settings to keep character alerts active.');return;}
    if(!response.ok)throw new Error('Dreamoria alerts HTTP '+response.status);
    const events=await response.json();let maxId=afterId;
    for(const event of (Array.isArray(events)?events:[])){
     maxId=Math.max(maxId,Number(event.id)||0);
     if(selectedDreamoriaCharacter&&String(event.characterId)!==String(selectedDreamoriaCharacter))continue;
     const title=(event.characterName||'Dreamoria character')+' · '+(event.title||'New roleplay activity');
     const body=String(event.body||'A new story moment is waiting.').slice(0,240);
     try{
      if(window.pilluDesktop?.isElectron){
       if(localStorage.getItem('pillu-desktop-notifications-enabled')==='true')await window.pilluDesktop.showNotification(title,body);
      }else if(Capacitor.isNativePlatform()){
       await scheduleNativeReminder(title,new Date(Date.now()+1800).toISOString(),'dreamoria-'+event.id,body,voiceOn,nativeRingtoneUri,'NONE',soundOn);
      }else if('Notification'in window&&Notification.permission==='granted'){
       if('serviceWorker'in navigator){const reg=await navigator.serviceWorker.ready;await reg.showNotification(title,{body,icon:'/pillu-icon.svg',tag:'dreamoria-event-'+event.id,data:{url:'/'}});}
       else new Notification(title,{body,icon:'/pillu-icon.svg'});
      }
     }catch(notifyError){console.warn('Dreamoria character notification failed:',notifyError);}
     if(voiceOn&&(!bluetoothOnly||bluetoothConnected))say((event.characterName||'Your character')+' says: '+body);
     if(alive)N((event.characterName||'Dreamoria character')+': '+body);
    }
    if(maxId>afterId)localStorage.setItem(cursorKey,String(maxId));
   }catch(error){console.warn('Dreamoria notification polling failed:',error);}
   finally{busy=false;}
  };
  poll();const timer=window.setInterval(poll,25000);return()=>{alive=false;window.clearInterval(timer)};
 },[authenticated,dreamoriaBridgeToken,dreamoriaAlertsEnabled,dreamoriaUrl,selectedDreamoriaCharacter,voiceOn,soundOn,nativeRingtoneUri,bluetoothOnly,bluetoothConnected]);
 async function load({silent=false}={}){if(!silent)REFRESHING(true);try{const [e,r,t,m,h,n]=await Promise.all([api('/api/events'),api('/api/reminders'),api('/api/tasks'),api('/api/chat/history'),api('/api/memories'),api('/api/notes')]);E(e);R(sortReminders(r));T(t);M(m);MM(h);PN(n||[]);return true;}catch(err){if(!silent)N('Refresh nahi hua: '+(err.message||'Backend connection error'));return false;}finally{if(!silent)REFRESHING(false);}}
 useEffect(()=>{let alive=true;const token=localStorage.getItem('pillu-auth-token');if(token){fetch(API+'/api/auth/me',{headers:{Authorization:'Bearer '+token}}).then(r=>{if(alive&&r.ok)setAuthenticated(true);else localStorage.removeItem('pillu-auth-token');}).catch(()=>localStorage.removeItem('pillu-auth-token')).finally(()=>{if(alive)setAuthChecking(false);});}else setAuthChecking(false);const expired=()=>setAuthenticated(false);window.addEventListener('pillu-auth-expired',expired);return()=>{alive=false;window.removeEventListener('pillu-auth-expired',expired);};},[]);
 async function handleLogin(e){e.preventDefault();setLoginBusy(true);setLoginError('');try{const r=await fetch(API+'/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:loginUser,password:loginPass})});const data=await r.json();if(!r.ok)throw new Error(data.message||'Invalid username or password');localStorage.setItem('pillu-auth-token',data.token);if(window.pilluDesktop?.isElectron){await window.pilluDesktop.saveAccount(loginUser,loginPass);localStorage.setItem('pillu-desktop-notifications-enabled','true');}setAuthenticated(true);setLoginPass('');}catch(err){setLoginError(err.message||'Login failed');}finally{setLoginBusy(false);}}
 async function handleLogout(){try{await api('/api/auth/logout',{method:'POST'});}catch{}if(window.pilluDesktop?.isElectron){try{await window.pilluDesktop.clearAccount();}catch(e){console.warn('Could not stop Windows background alerts:',e);}}localStorage.removeItem('pillu-auth-token');localStorage.removeItem('pillu-desktop-notifications-enabled');if(window.pilluDesktop?.isElectron){try{await window.pilluDesktop.clearDreamoriaAccount();}catch(e){console.warn('Could not clear Dreamoria background credentials:',e);}}setDreamoriaBridgeToken('');setAuthenticated(false);setLoginPass('');}
 useEffect(()=>{if(!authenticated)return;load();api('/api/push/status').then(PS).catch(()=>{});let stopped=false;(async()=>{try{const all=await api('/api/reminders');if(stopped)return;let checkin=all.find(x=>x.title==='Windy 5-minute check-in'||x.title==='Pillu 5-minute check-in');const first=new Date(Date.now()+5*60000).toISOString();const payload={title:'Windy 5-minute check-in',remindAt:checkin?.remindAt&&new Date(checkin.remindAt)>new Date()?checkin.remindAt:first,repeatType:'FIVE_MINUTES',voiceMessage:'',enabled:true,completed:false};if(checkin){checkin=await api('/api/reminders/'+checkin.id,{method:'PUT',body:JSON.stringify(payload)});}else{checkin=await api('/api/reminders',{method:'POST',body:JSON.stringify(payload)});}if(stopped||!checkin?.id)return;R(current=>sortReminders([...current.filter(x=>x.id!==checkin.id),checkin]));await scheduleNativeReminder(checkin.title,checkin.remindAt,checkin.id,'',voiceOn,nativeRingtoneUri,'FIVE_MINUTES',soundOn);N('24×7 check-in active — har 5 minute.');}catch(err){console.warn('Pillu check-in setup failed:',err);}})();const timer=setInterval(()=>{if(document.visibilityState==='visible')load({silent:true});},60000);const onVisible=()=>{if(document.visibilityState==='visible')load({silent:true});};document.addEventListener('visibilitychange',onVisible);return()=>{stopped=true;clearInterval(timer);document.removeEventListener('visibilitychange',onVisible);};},[authenticated]);
 useEffect(()=>{const onScroll=()=>{const y=window.scrollY||0;SET_BACK_TO_TOP(y>420);document.documentElement.style.setProperty('--pillu-parallax-y',Math.min(y*.12,110)+'px');};onScroll();window.addEventListener('scroll',onScroll,{passive:true});return()=>window.removeEventListener('scroll',onScroll);},[]);
 useEffect(()=>{localStorage.setItem('pillu-bookmarks',JSON.stringify(bookmarks));},[bookmarks]);
 useEffect(()=>{localStorage.setItem('pillu-clips',JSON.stringify(clips));},[clips]);
 useEffect(()=>{localStorage.setItem('pillu-home-widgets',JSON.stringify(homeWidgets));},[homeWidgets]);
 const homeWidgetOptions=[['planner','Planner overview'],['tasks','Tasks'],['events','Calendar events'],['reminders','Reminders'],['notes','Notes'],['daily','Daily companion'],['quick','Quick actions']];
 function toggleHomeWidget(id){setHomeWidgets(old=>old.includes(id)?old.filter(x=>x!==id):[...old,id]);}
 useEffect(()=>{if(!focusRunning)return;const timer=setInterval(()=>FSEC(s=>{if(s<=1){FRUN(false);N('Focus session complete! Take a short break.');return 0;}return s-1;}),1000);return()=>clearInterval(timer);},[focusRunning]);
 useEffect(()=>{
  const onPrompt=e=>{e.preventDefault();setInstallPrompt(e);};
  const onInstalled=()=>{setIsInstalled(true);setInstallPrompt(null);N('Pillu AI successfully installed! 🐾');};
  if(window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone)setIsInstalled(true);
  window.addEventListener('beforeinstallprompt',onPrompt);
  window.addEventListener('appinstalled',onInstalled);
  return()=>{window.removeEventListener('beforeinstallprompt',onPrompt);window.removeEventListener('appinstalled',onInstalled);};
 },[]);
 useEffect(()=>{if(!('serviceWorker'in navigator))return;const handler=e=>{if(e.data?.type==='PILLU_PUSH'&&voiceOn&&(!bluetoothOnly||bluetoothConnected)&&document.visibilityState==='visible'){say(e.data.voiceMessage||e.data.body||'Pillu has a new update.');}};navigator.serviceWorker.addEventListener('message',handler);return()=>navigator.serviceWorker.removeEventListener('message',handler);},[voiceOn,bluetoothOnly,bluetoothConnected]);
 useEffect(()=>{
  if(Capacitor.isNativePlatform())return;
  const checkDue=async()=>{
   // Electron reminders are claimed by the independent Windows background helper, not the UI renderer.
   if(window.pilluDesktop?.isElectron)return;
   if(document.visibilityState!=='visible')return;
   const nowMs=Date.now();
   const due=reminders.filter(r=>r.enabled!==false&&!r.completed&&r.remindAt&&new Date(r.remindAt).getTime()<=nowMs&&!firedReminderIds.current.has(String(r.id)));
   for(const r of due){
    const id=String(r.id);firedReminderIds.current.add(id);
    const checkinMessages=['🐾 Main Windy hoon! Hey, kaise ho? Abhi mood kaisa hai? 😊','💬 Main Windy hoon! Kya chal raha hai? Kis kaam par focus kar rahe ho? 🎯','💧 Main Windy hoon! Thoda paani pi lo aur ek deep breath lo. 🌿','⚡ Main Windy hoon! Energy level kaisa hai? Zarurat ho toh chhota break le lo. ☕','✨ Main Windy hoon! Aaj ka next chhota goal kya hai? 🚀','💗 Main Windy hoon! Sab theek? Main yahin hoon — batao kya scene hai. 🐱'];
    const message=r.title==='Windy 5-minute check-in'?checkinMessages[Math.floor(Date.now()/300000)%checkinMessages.length]:((r.voiceMessage||'').trim()||('Reminder: '+r.title));
    try{
     if(window.pilluDesktop?.isElectron){
      if(localStorage.getItem('pillu-desktop-notifications-enabled')==='true'){
       await window.pilluDesktop.showNotification('Pillu Reminder 🔔',r.title);
      }
     }else if('Notification'in window&&Notification.permission==='granted'){
      if('serviceWorker'in navigator){const reg=await navigator.serviceWorker.ready;await reg.showNotification('Pillu Reminder 🔔',{body:r.title,icon:'/pillu-icon.svg',tag:'pillu-reminder-'+id,data:{url:'/'}});}
      else new Notification('Pillu Reminder 🔔',{body:r.title,icon:'/pillu-icon.svg'});
     }
    }catch(err){console.warn('Reminder notification failed:',err);}
    if(!bluetoothOnly||bluetoothConnected){
     if(soundOn){
      try{if(ringtoneUrl){const audio=new Audio(ringtoneUrl);await audio.play();}else{const C=window.AudioContext||window.webkitAudioContext;if(C){const ctx=new C(),osc=ctx.createOscillator(),gain=ctx.createGain();osc.connect(gain);gain.connect(ctx.destination);osc.frequency.value=880;gain.gain.value=.07;osc.start();osc.stop(ctx.currentTime+.24);osc.onended=()=>ctx.close();}}}catch(err){console.warn('Reminder sound failed:',err);}
     }
     if(voiceOn)say(message);
    }
    try{
     const repeat=(r.repeatType||'NONE').toUpperCase();
     if(repeat==='FIVE_MINUTES'||repeat==='HOURLY'||repeat==='DAILY'||repeat==='WEEKLY'){
      const next=new Date(r.remindAt);next.setTime(next.getTime()+(repeat==='FIVE_MINUTES'?300000:repeat==='HOURLY'?3600000:repeat==='DAILY'?86400000:604800000));
      await api('/api/reminders/'+r.id,{method:'PUT',body:JSON.stringify({title:r.title,remindAt:next.toISOString(),repeatType:repeat,voiceMessage:r.voiceMessage||'',linkedType:r.linkedType||'',linkedId:r.linkedId||''})});
     }else await api('/api/reminders/'+r.id+'/complete',{method:'PATCH'});
     await load({silent:true});
    }catch(err){console.warn('Reminder completion/reschedule failed:',err);N('Reminder baj gaya, lekin status update nahi hua: '+(err.message||'Server error'));}
   }
  };
  checkDue();
  const timer=window.setInterval(checkDue,5000);
  return()=>window.clearInterval(timer);
 },[reminders,voiceOn,soundOn,ringtoneUrl,bluetoothOnly,bluetoothConnected]);


 async function send(text=input){
  if(!text.trim()||busy)return;
  const q=text.trim();I('');
  const remember=q.match(/^(?:remember|save memory|yaad rakhna|yaad rakh)\s+(.+)$/i);
  const task=q.match(/^(?:add task|task add karo|task banao)\s+(.+)$/i);
  const reminder=q.match(/^(?:remind me(?: to)?|reminder lagao|yaad dilana)\s+(.+?)\s+(?:at|on|par)\s+(\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2})$/i);
  const event=q.match(/^(?:add event|event banao|calendar mein add karo)\s+(.+?)\s+(?:at|on|par)\s+(\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2})$/i);
  if(remember||task||reminder||event){
   M(x=>[...x,{role:'user',content:q}]);B(true);
   try{
    let reply='';
    if(remember){await api('/api/memories',{method:'POST',body:JSON.stringify({content:remember[1],category:'Personal'})});reply='Bilkul! Maine ye baat apni memory mein save kar li. 🧠';}
    if(task){await api('/api/tasks',{method:'POST',body:JSON.stringify({title:task[1]})});reply='Task add kar diya! ✅';}
    if(reminder){const date=new Date(reminder[2].replace(' ','T'));const saved=await api('/api/reminders',{method:'POST',body:JSON.stringify({title:reminder[1],remindAt:date.toISOString()})});await scheduleNativeReminder(reminder[1],date.toISOString(),saved.id,'',voiceOn,nativeRingtoneUri,'NONE',soundOn);reply='Reminder save kar diya! 🔔';}
    if(event){const date=new Date(event[2].replace(' ','T'));await api('/api/events',{method:'POST',body:JSON.stringify({title:event[1],startsAt:date.toISOString(),category:'Personal'})});reply='Calendar event save kar diya! 📅';}
    M(x=>[...x,{role:'assistant',content:reply}]);EX('happy');if(voiceOn)say(reply);await load();
   }catch{M(x=>[...x,{role:'assistant',content:'Action save nahi ho paya. Date/time aur backend check karo.'}]);}
   finally{B(false);}return;
  }
  const lower=q.toLowerCase();
  if(/(show|list|what are).*(reminder|reminders)|reminders dikhao|mere reminders/i.test(lower)){const rows=reminders.filter(x=>!x.completed);const reply=rows.length?rows.map(x=>x.title+' — '+new Date(x.remindAt).toLocaleString()).join('\\n'):'Abhi koi reminder nahi hai.';M(x=>[...x,{role:'user',content:q},{role:'assistant',content:reply}]);if(voiceOn)say(reply);return;}
  if(/(show|list|what are).*(event|calendar)|calendar dikhao|mere events/i.test(lower)){const rows=events.filter(x=>new Date(x.startsAt)>=new Date()).slice(0,8);const reply=rows.length?rows.map(x=>x.title+' — '+new Date(x.startsAt).toLocaleString()).join('\\n'):'Aane wale calendar events nahi hain.';M(x=>[...x,{role:'user',content:q},{role:'assistant',content:reply}]);if(voiceOn)say(reply);return;}
  M(x=>[...x,{role:'user',content:q}]);B(true);
  try{const d=await api('/api/chat',{method:'POST',body:JSON.stringify({message:q})});M(x=>[...x,{role:'assistant',content:d.reply}]);EX('speaking');if(voiceOn)say(d.reply);}
  catch{M(x=>[...x,{role:'assistant',content:'Server se connection nahi ho pa raha.'}]);}
  finally{B(false);}
 }
 function stopContinuous(){continuousRef.current=false;CV(false);LS(false);try{recognitionRef.current?.stop();}catch{}}
 function startContinuous(){const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR){N('Continuous voice ke liye Android/desktop Chrome use karein.');return;}continuousRef.current=true;CV(true);const start=()=>{if(!continuousRef.current)return;const rec=new SR();recognitionRef.current=rec;rec.lang='hi-IN';rec.continuous=false;rec.interimResults=false;rec.onstart=()=>{LS(true);EX('listening');};rec.onresult=e=>{const heard=e.results?.[e.results.length-1]?.[0]?.transcript;if(heard)send(heard);};rec.onerror=()=>{LS(false);EX('idle');};rec.onend=()=>{LS(false);if(continuousRef.current){EX('thinking');setTimeout(()=>{if(continuousRef.current)start();},700);}};try{rec.start();}catch{}};start();N('Pillu continuous voice mode on hai. Bolna shuru karein.');}
 function listen(){startContinuous();}

 async function enableNotifications(){
  if(window.pilluDesktop?.isElectron){
   try{
    const supported=await window.pilluDesktop.notificationsSupported();
    if(!supported){N('Windows is system par native notifications supported nahi hain.');return;}
    await window.pilluDesktop.enableBackground();
    localStorage.setItem('pillu-desktop-notifications-enabled','true');
    NP('granted');
    await window.pilluDesktop.showNotification('Pillu AI background alerts enabled 🐾','Ab EXE band hone aur Windows restart ke baad bhi due reminders, tasks, events aur note alerts aa sakte hain. PC on aur internet connected hona chahiye.');
    N('Windows background helper enabled. Startup par automatically chalega.');
   }catch(e){N('Background alerts enable nahi hue: '+(e.message||'Pehle login karein.'));}
   return;
  }
  if(Capacitor.isNativePlatform()){
   try{const permission=await NativePillu.requestNotificationPermission();const exact=await NativePillu.requestExactAlarmPermission();N(exact.granted?'Android notifications aur exact alarms ready hain.':permission.granted?'Notification allowed. Exact alarm permission settings mein enable karke Pillu par wapas aayein.':'Android notification permission allow karein.');return;}
   catch(e){N('Android permission request failed: '+e.message);return;}
  }
  if(!('Notification'in window)){N('Is browser mein notifications supported nahi hain. Chrome installable PWA try karein.');return;}
  const permission=await Notification.requestPermission();NP(permission);
  if(permission==='granted'){
   if('serviceWorker'in navigator){const reg=await navigator.serviceWorker.ready;await reg.showNotification('Pillu AI notifications enabled 🐾',{body:'Ab Pillu tumhe reminders aur updates bhej sakti hai.',icon:'/pillu-icon.svg',tag:'pillu-enabled'});}
   N('Mobile notifications enabled!');
  } else N('Notification permission allow nahi hui.');
 }
 async function testNotification(){
  const text='Hello! Main Windy hoon. Ye tumhara Windows desktop notification test hai.';
  if(window.pilluDesktop?.isElectron){
   try{
    const supported=await window.pilluDesktop.notificationsSupported();
    if(!supported)throw new Error('Windows native notifications supported nahi hain.');
    await window.pilluDesktop.testAlert({title:'Pillu AI Desktop 🐾',body:text,voiceText:text,voiceOn,voiceStyle});
    N(voiceOn?'Windows notification + voice test bhej diya.':'Windows notification test bhej diya. Voice checkbox off hai.');
   }catch(err){N('Windows notification fail: '+(err.message||'Unknown error'));}
   return;
  }
  if(voiceOn)say(text);
  if(!('Notification'in window)){N('Is browser mein desktop notifications supported nahi hain.');return;}
  if(!voiceOn)N('Voice disabled hai — Pillu voice announcements checkbox enable karein.');
  let permission=Notification.permission;
  if(permission!=='granted')permission=await Notification.requestPermission();
  NP(permission);
  if(permission!=='granted'){N('Desktop notification permission allow nahi hui.');return;}
  try{
   if('serviceWorker'in navigator){
    const reg=await navigator.serviceWorker.ready;
    await reg.showNotification('Pillu AI Desktop 🐾',{body:text,icon:'/pillu-icon.svg',badge:'/pillu-192.png',tag:'pillu-desktop-test-'+Date.now(),data:{url:'/'}});
   }else{
    const notification=new Notification('Pillu AI Desktop 🐾',{body:text,icon:'/pillu-icon.svg'});
    notification.onclick=()=>{window.focus();notification.close();};
   }
   N('Windows desktop test notification bhej diya.');
  }catch(err){console.error('Desktop notification test failed:',err);N('Desktop notification fail: '+(err.message||'Browser error'));}
 }

 async function subscribePush(){
  try{
   if(!('serviceWorker'in navigator)||!('PushManager'in window)){N('Web Push supported nahi hai. Android Chrome par HTTPS installed PWA use karein.');return;}
   if(!('Notification'in window)){N('Is browser mein notifications supported nahi hain.');return;}
   let permission=Notification.permission;
   if(permission!=='granted')permission=await Notification.requestPermission();
   NP(permission);
   if(permission!=='granted'){N('Notification permission allow nahi hui.');return;}
   const keyData=await api('/api/push/public-key');
   const publicKey=keyData.publicKey;
   if(!publicKey){N('Render backend par VAPID_PUBLIC_KEY set nahi hai.');return;}
   const reg=await navigator.serviceWorker.ready;
   let sub=await reg.pushManager.getSubscription();
   if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:vapidKeyBytes(publicKey)});
   await api('/api/push/subscribe',{method:'POST',body:JSON.stringify(sub.toJSON())});
   const status=await api('/api/push/status');PS(status);
   if(status.configured)N('Pillu background push enabled! Is device ki subscription save ho gayi. 🐾');
   else N('Device registered. Ab Render par matching VAPID keys set karni hain.');
  }catch(err){console.error(err);N('Push setup fail hua: '+(err.message||'Unknown error'));}
 }
 async function testBackgroundPush(){
  try{const result=await api('/api/push/test',{method:'POST'});PS(await api('/api/push/status'));if(!result.configured)N('Backend VAPID keys missing hain. Render Environment mein keys set karo.');else if(!result.attempted)N('Abhi koi device subscribed nahi hai. Pehle Enable background mobile push dabao.');else N(`Background test: ${result.delivered} delivered, ${result.failed} failed.`);}
  catch(err){N('Background push test fail: '+(err.message||'Server error'));}
 }
 async function addMemory(e){e.preventDefault();if(!memoryText.trim())return;await api('/api/memories',{method:'POST',body:JSON.stringify({content:memoryText,category:'Personal'})});MT('');await load();N('Memory saved! Pillu ise future chats mein use karegi.');}
 async function deleteMemory(id){await api('/api/memories/'+id,{method:'DELETE'});load();}
 async function addEvent(e){e.preventDefault();try{const editing=editEventId;await api(editing?'/api/events/'+editing:'/api/events',{method:editing?'PUT':'POST',body:JSON.stringify({title:eventTitle,startsAt:new Date(eventAt).toISOString(),category:eventCat})});ET('');EA('');EEI(null);await load();N(editing?'Calendar event updated!':'Calendar event saved!');}catch(err){N('Event save failed: '+(err.message||'Server error'));}}
  function editEvent(ev){EEI(ev.id);ET(ev.title||'');EA(toLocalDateTimeValue(ev.startsAt));EC(ev.category||'Personal');PK('event');window.scrollTo({top:0,behavior:'smooth'});}
  async function deleteEvent(id){if(!window.confirm('Delete this calendar event?'))return;try{await api('/api/events/'+id,{method:'DELETE'});if(editEventId===id){EEI(null);ET('');EA('');}await load({silent:true});N('Event deleted.');}catch(err){N('Event delete failed: '+(err.message||'Server error'));}}
 async function addSampleReminders(){
  const nowMs=Date.now();
  const samples=[
   {title:'🐾 Pillu hourly check-in — How are you?',hours:1,repeatType:'HOURLY',voiceMessage:'Main Windy hoon! 😊 Hey! How are you? What is going on? Tell me how your day is.'},
    {title:'💬 Quick mood check-in',hours:1.5,repeatType:'NONE',voiceMessage:'Main Windy hoon! How are you feeling right now? I am here if you want to talk.'},
   {title:'💧 Had some water?',hours:2,repeatType:'NONE',voiceMessage:'Main Windy hoon! Quick check-in: had some water? Stay hydrated.'},
   {title:'☕ Take a small break',hours:3,repeatType:'NONE',voiceMessage:'You have been going for a while. Take a small break.'},
   {title:'🌸 How is your day going?',hours:4,repeatType:'NONE',voiceMessage:'How is your day going? Pillu is here if you want to talk.'},
   {title:'😊 Smile — Pillu is here',hours:5,repeatType:'NONE',voiceMessage:'Just a little reminder to smile. Pillu is here.'}
  ];
  const normalizeSampleTitle=value=>(value||'').replace(/^\p{Extended_Pictographic}+(?:\s|\uFE0F)*/u,'').trim();
  const existing=new Set(reminders.map(x=>normalizeSampleTitle(x.title)));
  const pending=samples.filter(x=>!existing.has(normalizeSampleTitle(x.title)));
  if(!pending.length){N('Sample reminders pehle se added hain.');return;}
  try{for(const item of pending){const due=new Date(nowMs+item.hours*3600000).toISOString();const saved=await api('/api/reminders',{method:'POST',body:JSON.stringify({title:item.title,remindAt:due,repeatType:item.repeatType,voiceMessage:item.voiceMessage})});if(saved?.id&&saved.enabled!==false)await scheduleNativeReminder(saved.title,due,saved.id,item.voiceMessage,voiceOn,nativeRingtoneUri,item.repeatType,soundOn);}
   await load();N('✨ '+pending.length+' sample reminders added. 🐾 One check-in repeats every hour; baaki are one-time reminders.');
  }catch(err){await load({silent:true});N('Sample reminders poore add nahi hue: '+(err.message||'Server error'));}
 }
 async function saveReminder(e){
  e.preventDefault();
  const title=remTitle.trim(), parsed=new Date(remAt);
  if(!title){N('Reminder ka title likhein.');return;}
  if(!remAt||Number.isNaN(parsed.getTime())){N('Valid date aur time select karein.');return;}
  if(parsed.getTime()<=Date.now()){N('Reminder ke liye future date aur time select karein.');return;}
  const due=parsed.toISOString(), editingId=editReminderId;
  const payload={title,remindAt:due,repeatType:remRepeat,voiceMessage:remVoice.trim(),linkedType:plannerReminderLink.split(':')[0]||'',linkedId:plannerReminderLink.split(':')[1]||''};
  try{
   const saved=editingId
    ? await api('/api/reminders/'+editingId,{method:'PUT',body:JSON.stringify(payload)})
    : await api('/api/reminders',{method:'POST',body:JSON.stringify(payload)});
   if(editingId)await cancelNativeReminder(editingId);
   if(saved?.id&&saved.enabled!==false)await scheduleNativeReminder(saved.title||title,due,saved.id,remVoice.trim(),voiceOn,nativeRingtoneUri,remRepeat,soundOn);
   R(current=>sortReminders(editingId?current.map(x=>x.id===saved.id?saved:x).filter(Boolean):[...current,saved]));
   RT('');RA('');RR('NONE');RV('');PRL('');ERI(null);
   N(editingId?'Reminder updated!':'Reminder saved!');
  }catch(err){N('Reminder save nahi hua: '+(err.message||'Server error'));}
 }
 function editReminder(r){ERI(r.id);RT(r.title);RA(toLocalDateTimeValue(r.remindAt));RR(r.repeatType||'NONE');RV(r.voiceMessage||'');PRL(r.linkedType&&r.linkedId?r.linkedType+':'+r.linkedId:'');}
 async function toggleReminder(r){
  const enabled=r.enabled===false;
  try{
   const updated=await api('/api/reminders/'+r.id,{method:'PUT',body:JSON.stringify({enabled:String(enabled)})});
   R(current=>sortReminders(current.map(x=>x.id===r.id?updated:x)));
   if(enabled)await scheduleNativeReminder(updated.title,updated.remindAt,updated.id,updated.voiceMessage||'',voiceOn,nativeRingtoneUri,updated.repeatType||'NONE',soundOn);
   else await cancelNativeReminder(r.id);
   N(enabled?'Reminder enabled!':'Reminder paused.');
  }catch(err){N('Reminder status update nahi hua: '+(err.message||'Server error'));}
 }
 async function completeReminder(id){
  const before=reminders.find(x=>x.id===id);
  try{
   const updated=await api('/api/reminders/'+id+'/complete',{method:'PATCH'});
   R(current=>sortReminders(current.map(x=>x.id===id?updated:x)));
   if(updated.completed)await cancelNativeReminder(id);
   else if(new Date(updated.remindAt)>new Date())await scheduleNativeReminder(updated.title,updated.remindAt,updated.id,updated.voiceMessage||'',voiceOn,nativeRingtoneUri,updated.repeatType||'NONE');
   N(updated.completed?'Reminder completed!':'Reminder restored.');
  }catch(err){N('Reminder complete nahi hua: '+(err.message||'Server error'));if(before)R(current=>current.map(x=>x.id===id?before:x));}
 }
 async function snoozeReminder(reminder,minutes){
  const due=new Date(Date.now()+minutes*60000).toISOString();
  const payload={title:reminder.title,remindAt:due,repeatType:reminder.repeatType||'NONE',voiceMessage:reminder.voiceMessage||'',linkedType:reminder.linkedType||'',linkedId:reminder.linkedId||'',enabled:true};
  try{
   await cancelNativeReminder(reminder.id);
   const updated=await api('/api/reminders/'+reminder.id,{method:'PUT',body:JSON.stringify(payload)});
   R(current=>sortReminders(current.map(x=>x.id===reminder.id?updated:x)));
   if(updated?.enabled!==false)await scheduleNativeReminder(updated.title||reminder.title,due,updated.id,updated.voiceMessage||'',voiceOn,nativeRingtoneUri,updated.repeatType||'NONE',soundOn);
   N('Reminder snoozed for '+minutes+' minute'+(minutes===1?'':'s')+'.');
  }catch(err){N('Reminder snooze failed: '+(err.message||'Server error'));await load({silent:true});}
 }
 async function deleteReminder(id){
  if(!window.confirm('Delete this reminder?'))return;
  const previous=reminders;
  R(current=>current.filter(x=>x.id!==id));
  if(editReminderId===id){ERI(null);RT('');RA('');RR('NONE');RV('');}
  try{await api('/api/reminders/'+id,{method:'DELETE'});await cancelNativeReminder(id);N('Reminder deleted.');}
  catch(err){R(previous);N('Delete nahi hua: '+(err.message||'Server error'));}
 }
 async function testMobileNotification(){
  if(Capacitor.isNativePlatform()){
   try{await NativePillu.test({title:'Pillu AI Mobile Test',voiceMessage:'Hello! Pillu mobile notification test.',voiceEnabled:voiceOn,soundEnabled:soundOn,soundUri:nativeRingtoneUri});N('Android test notification trigger ho gaya.');}
   catch(e){N('Android mobile test fail: '+e.message);}
   return;
  }
  await testBackgroundPush();
 }
 async function connectBluetoothDevice(){
  if(!navigator.bluetooth?.requestDevice){N('Is browser mein Web Bluetooth supported nahi hai. Chrome/Edge HTTPS par BLE device try karein.');return;}
  try{
   const device=await navigator.bluetooth.requestDevice({acceptAllDevices:true});
   device.addEventListener('gattserverdisconnected',()=>BTC(false));
   if(!device.gatt){N('Ye device Bluetooth GATT connection support nahi karta. Audio headsets aksar yahan available nahi hote.');return;}
   const server=await device.gatt.connect();
   BTD(device);BTC(!!server.connected);
   N('Bluetooth device connected: '+(device.name||'Selected device'));
  }catch(e){N('Bluetooth connect nahi hua: '+(e.message||'Device selection cancelled'));}
 }
 async function testReminderSound(){
  const msg='Hello! Main Windy hoon. Ye tumhara reminder notification test hai.';
  if(bluetoothOnly&&!bluetoothConnected){N('Bluetooth-only ON hai, lekin selected Bluetooth device connected nahi hai.');return;}
  if(Capacitor.isNativePlatform()){try{await NativePillu.test({title:'Pillu AI Test Notification',voiceMessage:msg,voiceEnabled:voiceOn,soundEnabled:soundOn,soundUri:nativeRingtoneUri});N('Android sound + voice test trigger ho gaya.');}catch(e){N('Native test failed: '+e.message);}return;}
  if(soundOn){
   if(ringtoneUrl){const a=new Audio(ringtoneUrl);a.play().catch(()=>N('Sound play karne ke liye page par interaction karein.'));}
   else if(ringtone==='chime'){try{const C=window.AudioContext||window.webkitAudioContext;if(C){const c=new C(),o=c.createOscillator(),g=c.createGain();o.connect(g);g.connect(c.destination);o.frequency.value=880;g.gain.value=.08;o.start();o.stop(c.currentTime+.22);}}catch{}}
  }
  await testNotification();
 }
 async function chooseNativeRingtone(){if(!Capacitor.isNativePlatform()){N('Android app mein is button se device audio file select karein.');return;}try{const result=await NativePillu.pickRingtone();NRU(result.uri);NRN(result.name||'Custom ringtone');N('Android custom ringtone selected.');}catch(e){N('Ringtone select nahi hua: '+e.message);}}
 async function chooseRingtone(e){const file=e.target.files?.[0];if(!file)return;if(ringtoneUrl)URL.revokeObjectURL(ringtoneUrl);RURL(URL.createObjectURL(file));RTONE(file.name);if(window.pilluDesktop?.isElectron){try{const dataUrl=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file);});const base64=String(dataUrl).split(',')[1]||'';await window.pilluDesktop.saveRingtone(file.name,base64);N('Custom Windows background ringtone saved.');}catch(err){N('Windows ringtone save failed: '+(err.message||'Use WAV, MP3 or WMA under 10 MB.'));}}}
 async function addReminder(e){e.preventDefault();const due=new Date(remAt).toISOString();await api('/api/reminders',{method:'POST',body:JSON.stringify({title:remTitle,remindAt:due})});await scheduleNativeReminder(remTitle,due,null,'',voiceOn,nativeRingtoneUri,'NONE',soundOn);RT('');RA('');if('Notification'in window&&Notification.permission==='default')Notification.requestPermission();await load();N('Reminder saved!');}
 async function addTask(e){e.preventDefault();const title=taskTitle.trim();if(!title)return;try{const editing=editTaskId;await api(editing?'/api/tasks/'+editing:'/api/tasks',{method:editing?'PUT':'POST',body:JSON.stringify({title,dueDate:taskDueDate||''})});TT('');TDU('');ETI(null);await load({silent:true});N(editing?'Task updated!':'Task added!');}catch(err){N('Task save failed: '+(err.message||'Server error'));}}
  function editTask(task){ETI(task.id);TT(task.title||'');TDU(task.dueDate||'');PK('task');window.scrollTo({top:0,behavior:'smooth'});}
  async function snoozeTask(task,minutes){
   const due=new Date(Date.now()+minutes*60000).toISOString();
   try{
    const saved=await api('/api/reminders',{method:'POST',body:JSON.stringify({title:'Task reminder: '+task.title,remindAt:due,repeatType:'NONE',voiceMessage:'Reminder: '+task.title,linkedType:'task',linkedId:String(task.id)})});
    if(saved?.id&&saved.enabled!==false)await scheduleNativeReminder(saved.title,due,saved.id,saved.voiceMessage||'',voiceOn,nativeRingtoneUri,'NONE',soundOn);
    await load({silent:true});N('Task reminder snoozed for '+minutes+' minute'+(minutes===1?'':'s')+'.');
   }catch(err){N('Task snooze failed: '+(err.message||'Server error'));}
  }
  async function deleteTask(id){if(!window.confirm('Delete this task?'))return;try{await api('/api/tasks/'+id,{method:'DELETE'});if(editTaskId===id){ETI(null);TT('');TDU('');}await load({silent:true});N('Task deleted.');}catch(err){N('Task delete failed: '+(err.message||'Server error'));}}
 const monthStart=new Date(month.getFullYear(),month.getMonth(),1), days=new Date(month.getFullYear(),month.getMonth()+1,0).getDate(), offset=monthStart.getDay();
 const eventDays=useMemo(()=>new Set([...events.map(x=>new Date(x.startsAt).toDateString()),...tasks.filter(x=>x.dueDate).map(x=>new Date(x.dueDate).toDateString()),...reminders.map(x=>new Date(x.remindAt).toDateString()),...plannerNotes.map(x=>new Date(x.createdAt).toDateString())]),[events,tasks,reminders,plannerNotes]);
 const dateKey=value=>{if(!value)return '';const raw=String(value);if(/^\d{4}-\d{2}-\d{2}$/.test(raw))return raw;const d=new Date(value);if(Number.isNaN(d.getTime()))return '';return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());};
 const sortItems=(items,mode,dateField)=>[...items].sort((a,b)=>{const av=a[dateField]||a.createdAt||'',bv=b[dateField]||b.createdAt||'';const nowMs=Date.now();const past=(item,value)=>{if(!value)return false;const d=new Date(value);if(Number.isNaN(d.getTime()))return false;if(dateField==='dueDate'&&/^\\d{4}-\\d{2}-\\d{2}$/.test(String(value)))d.setHours(23,59,59,999);return d.getTime()<nowMs;};const ap=past(a,av),bp=past(b,bv);if(ap!==bp)return ap?1:-1;if(mode==='titleAsc'||mode==='titleDesc'){const n=String(a.title||'').localeCompare(String(b.title||''),undefined,{sensitivity:'base'});return mode==='titleAsc'?n:-n;}if(mode==='status'){const n=Number(!!a.completed||a.enabled===false)-Number(!!b.completed||b.enabled===false);return n||new Date(av)-new Date(bv);}const n=new Date(av).getTime()-new Date(bv).getTime();return mode==='dateDesc'?-n:n;});
 const sortedTasks=sortItems(tasks,listSort.tasks,'dueDate');
 const sortedEvents=sortItems(events,listSort.events,'startsAt');
  const selfMadeEvents=sortedEvents.filter(x=>{const category=String(x.category||'').toLowerCase(),title=String(x.title||'').toLowerCase();return !category.startsWith('world festival · demo')&&!category.startsWith('daily festival')&&!category.includes('fictional demo festival')&&!title.startsWith('daily festival demo')&&!title.startsWith('demo fictional');});
 const calendarMonthKey=month.getFullYear()+'-'+pad(month.getMonth()+1);
 const calendarMonthEvents=sortedEvents.filter(x=>{const d=new Date(x.startsAt);return d.getFullYear()===month.getFullYear()&&d.getMonth()===month.getMonth();});
 const sortedReminders=sortItems(reminders,listSort.reminders,'remindAt');
 const homeUpcomingReminders=sortedReminders.filter(r=>!r.completed&&r.enabled!==false).slice(0,5);
 const noteDate=n=>{if(n.linkedType==='event'){const x=events.find(v=>String(v.id)===String(n.linkedId));if(x)return dateKey(x.startsAt);}if(n.linkedType==='task'){const x=tasks.find(v=>String(v.id)===String(n.linkedId));if(x)return dateKey(x.dueDate||x.createdAt);}return dateKey(n.createdAt)||'9999-12-31';};
 const sortedNotes=sortItems(plannerNotes,listSort.notes,'createdAt');
 const pageItems=(items,key)=>{const page=cardPages[key]||1;return items.slice((page-1)*6,page*6);};
 const pager=(items,key)=>items.length>6?<div className="card-pagination"><span>Page {cardPages[key]||1} of {Math.ceil(items.length/6)}</span><button disabled={(cardPages[key]||1)<=1} onClick={()=>setCardPages(p=>({...p,[key]:Math.max(1,(p[key]||1)-1)}))}>‹ Previous</button><button disabled={(cardPages[key]||1)>=Math.ceil(items.length/6)} onClick={()=>setCardPages(p=>({...p,[key]:Math.min(Math.ceil(items.length/6),(p[key]||1)+1)}))}>Next ›</button></div>:null;
 const selectedDayEvents=selectedCalendarDate?sortedEvents.filter(x=>dateKey(x.startsAt)===selectedCalendarDate):[];
 const selectedDayTasks=selectedCalendarDate?sortedTasks.filter(x=>dateKey(x.dueDate||x.createdAt)===selectedCalendarDate):[];
 const selectedDayReminders=selectedCalendarDate?sortedReminders.filter(x=>dateKey(x.remindAt)===selectedCalendarDate):[];
 const selectedDayNotes=selectedCalendarDate?sortedNotes.filter(x=>noteDate(x)===selectedCalendarDate):[];
 const selectedDayPanel=selectedCalendarDate?<div className="selected-day-panel"><div className="section-head"><h3>{new Date(selectedCalendarDate+'T12:00:00').toLocaleDateString('en-IN',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</h3><button onClick={()=>setSelectedCalendarDate('')}>Close</button></div>
 <div className="section-head"><b>Events · {selectedDayEvents.length}</b><button className="gold" onClick={()=>{EEI(null);ET('');EA(selectedCalendarDate+'T09:00');EC('Personal');PK('event');S('planner');}}>＋ Add</button></div>{selectedDayEvents.map(x=><div className="line" key={'se'+x.id}>📅 <span>{x.title}<small>{new Date(x.startsAt).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}</small></span><button onClick={()=>{editEvent(x);S('planner');}}>Edit</button><button className="del" onClick={()=>deleteEvent(x.id)}>Delete</button></div>)}
 <div className="section-head"><b>Tasks · {selectedDayTasks.length}</b><button className="gold" onClick={()=>{ETI(null);TT('');TDU(selectedCalendarDate);PK('task');S('planner');}}>＋ Add</button></div>{selectedDayTasks.map(x=><div className="line" key={'st'+x.id}>✓ <span>{x.title}<small>{x.completed?'Completed':'Open'}</small></span><button onClick={()=>{editTask(x);S('planner');}}>Edit</button><button className="del" onClick={()=>deleteTask(x.id)}>Delete</button></div>)}
 <div className="section-head"><b>Reminders · {selectedDayReminders.length}</b><button className="gold" onClick={()=>{ERI(null);RT('');RA(selectedCalendarDate+'T09:00');RV('');RR('NONE');PRL('');PK('reminder');S('planner');}}>＋ Add</button></div>{selectedDayReminders.map(x=><div className="line" key={'sr'+x.id}>🔔 <span>{x.title}<small>{new Date(x.remindAt).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}</small></span><button onClick={()=>{editReminder(x);S('planner');}}>Edit</button><button className="del" onClick={()=>deleteReminder(x.id)}>Delete</button></div>)}
 <div className="section-head"><b>Notes · {selectedDayNotes.length}</b><button className="gold" onClick={()=>{PNE(null);PNT('');PNC('');PNRA('');PNL('');PK('note');S('planner');}}>＋ Add</button></div>{selectedDayNotes.map(x=><div className="line" key={'sn'+x.id}>📝 <span>{x.title}</span><button onClick={()=>{PNE(x.id);PNT(x.title||'');PNC(x.content||'');PNRA(x.reminderAt?toLocalDateTimeValue(x.reminderAt):'');PNL(x.linkedType&&x.linkedId?x.linkedType+':'+x.linkedId:'');PK('note');S('planner');}}>Edit</button><button className="del" onClick={async()=>{if(!window.confirm('Delete this note?'))return;try{await api('/api/notes/'+x.id,{method:'DELETE'});await load({silent:true});N('Note deleted.');}catch(err){N('Note delete failed: '+err.message);}}}>Delete</button></div>)}
 {!selectedDayEvents.length&&!selectedDayTasks.length&&!selectedDayReminders.length&&!selectedDayNotes.length&&<p className="muted">Is date par koi item scheduled nahi hai.</p>}</div>:null;

 const dayEvents=events.filter(x=>new Date(x.startsAt).toDateString()===now.toDateString());
 function addBookmark(e){e.preventDefault();const title=bookmarkTitle.trim(),raw=bookmarkUrl.trim();if(!title||!raw)return;let url=raw;if(!url.toLowerCase().startsWith('http://')&&!url.toLowerCase().startsWith('https://'))url='https://'+url;try{new URL(url);}catch{N('Valid website URL enter karein.');return;}SB(old=>[{id:Date.now(),title,url},...old]);BT('');BU('');N('Bookmark saved on this device.');}
 function addClip(e){e.preventDefault();if(!clipText.trim())return;SC(old=>[{id:Date.now(),text:clipText.trim(),createdAt:new Date().toISOString()},...old].slice(0,50));CT('');N('Clipboard item saved.');}
 async function copyClip(value){try{await navigator.clipboard.writeText(value);N('Copied to clipboard.');}catch{N('Clipboard access unavailable. Browser permission check karein.');}}
 useEffect(()=>{if(!authenticated)return;api('/api/companion').then(value=>{setActiveCompanion(value||null);if(value?.voiceStyle){VSTYLE(value.voiceStyle);localStorage.setItem('pillu-voice-style',value.voiceStyle);}if(value)localStorage.setItem('pillu-companion',JSON.stringify(value));}).catch(()=>{});},[authenticated]);
 async function loginDreamoria(){
  let base=dreamoriaUrl.trim();while(base.endsWith('/'))base=base.slice(0,-1);
  if(!base.startsWith('https://')){N('Dreamoria ka HTTPS URL enter karein.');return;}
  if(!dreamoriaUsername.trim()||!dreamoriaPassword){N('Dreamoria username aur password enter karein.');return;}
  setDreamoriaLoginBusy(true);
  try{const response=await fetch(base+'/api/auth/login',{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:dreamoriaUsername.trim(),password:dreamoriaPassword})});const raw=await response.text();let data={};try{data=JSON.parse(raw)}catch{}if(!response.ok)throw Error(data.error||'Dreamoria login failed (HTTP '+response.status+').');localStorage.setItem('pillu-dreamoria-url',base);localStorage.setItem('pillu-dreamoria-username',dreamoriaUsername.trim());if(window.pilluDesktop?.isElectron){try{await window.pilluDesktop.saveDreamoriaAccount(base,dreamoriaUsername.trim(),dreamoriaPassword);}catch(saveError){N('Windows background Dreamoria alerts could not save credentials: '+(saveError.message||'Unknown error'));}}setDreamoriaPassword('');if(!data.bridgeToken)throw Error('Dreamoria ne secure bridge token nahi diya.');setDreamoriaBridgeToken(data.bridgeToken);N('Dreamoria login successful. Roleplay characters load ho rahe hain…');await loadDreamoriaCharacters(data.bridgeToken);}catch(error){N(error.message||'Dreamoria login failed.');}finally{setDreamoriaLoginBusy(false);}
 }
 async function loadDreamoriaCharacters(token=dreamoriaBridgeToken){
  let base=dreamoriaUrl.trim();while(base.endsWith('/'))base=base.slice(0,-1);if(!base.startsWith('https://')){N('Dreamoria ka HTTPS URL enter karein.');return;}
  setDreamoriaBusy(true);try{if(!token)throw Error('Pehle Dreamoria mein Sign in karein; page refresh ke baad dobara sign-in karna hoga.');localStorage.setItem('pillu-dreamoria-url',base);const response=await fetch(base+'/api/pillu-bridge/roleplay-characters',{credentials:'omit',headers:{Accept:'application/json',Authorization:'Bearer '+token}});if(response.status===401)throw Error('Dreamoria sign-in required. Username/password enter karke Sign in dabayein.');if(!response.ok)throw Error('Dreamoria connection failed (HTTP '+response.status+').');const list=await response.json();setDreamoriaCharacters(Array.isArray(list)?list:[]);if(list?.length)setSelectedDreamoriaCharacter(String(list[0].characterId));else N('Dreamoria mein abhi koi saved roleplay character nahi mila.');}catch(error){N(error.message||'Dreamoria connect nahi hua.');}finally{setDreamoriaBusy(false);}
 }
 async function syncDreamoriaCompanion(){
  const character=dreamoriaCharacters.find(item=>String(item.characterId)===String(selectedDreamoriaCharacter));if(!character){N('Pehle Dreamoria ka character select karein.');return;}
  let base=dreamoriaUrl.trim();while(base.endsWith('/'))base=base.slice(0,-1);let imageUrl=character.image||'';if(imageUrl&&!imageUrl.startsWith('http://')&&!imageUrl.startsWith('https://')){try{imageUrl=new URL(imageUrl,base).href;}catch{}}
  const voiceStyle=['male','boy','man'].includes(String(character.gender||'').toLowerCase())?'anime-boy':'anime-girl';
  try{const saved=await api('/api/companion',{method:'PUT',body:JSON.stringify({...character,imageUrl,voiceStyle,sourceSession:character.sessionTitle||''})});setActiveCompanion(saved);VSTYLE(voiceStyle);localStorage.setItem('pillu-voice-style',voiceStyle);localStorage.setItem('pillu-companion',JSON.stringify(saved));N(character.name+' ab Pillu AI companion hai! 🌸');}catch(error){N('Companion sync failed: '+error.message);}
 }
 const nav=[['home',Home,'Dashboard'],['planner',CalendarDays,'Planner'],['chat',MessageCircle,'Chat with Pillu'],['utility',Wrench,'Utility Hub'],['memory',Brain,'AI Memory'],['settings',Settings,'Settings']];
 if(authChecking)return <div className="login-screen"><div className="login-card"><h2>🐾 Pillu AI</h2><p>Checking your secure session…</p></div></div>;
 if(!authenticated)return <div className="login-screen"><form className="login-card" onSubmit={handleLogin}><div className="login-mark">🐾</div><h2>Welcome back</h2><p>Sign in to your personal Pillu workspace</p><label>Username<input autoComplete="username" value={loginUser} onChange={e=>setLoginUser(e.target.value)} required placeholder="Enter username"/></label><label>Password<input type="password" autoComplete="current-password" value={loginPass} onChange={e=>setLoginPass(e.target.value)} required placeholder="Enter password"/></label>{loginError&&<div className="login-error">{loginError}</div>}<button className="gold" disabled={loginBusy}>{loginBusy?"Signing in…":"Login"}</button></form></div>;
 return <div className="shell"><aside><div className="brand"><PawPrint/><b>Pillu AI</b><small>Personal AI Companion</small></div><div className="neko"><img className={"cat-avatar expression-"+expression} src="/pillu-avatar.png" alt="Pillu AI neko avatar"/><b>Pillu</b><span>Always here for you ♡</span></div><nav>{nav.map(([id,Icon,label])=><button className={tab===id?'sel':''} onClick={()=>S(id)} key={id}><Icon size={18}/>{label}</button>)}</nav><div className="sidefoot">🐾 Pillu AI v3.0<br/><small>Online companion</small><button className="logout-button" onClick={handleLogout}>↪ Logout</button></div></aside>
 <main><header className="app-header"><div><small>YOUR PERSONAL AI COMPANION</small><h1>{tab==='home'?'Welcome back, Arpit!':nav.find(x=>x[0]===tab)?.[2]}</h1></div><div className="header-actions"><div className="datepill">{now.toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short'})}</div>{!isInstalled&&<button className="gold install-btn" onClick={installPillu}>⬇ Install App</button>}{isInstalled&&<span className="installed-pill">✓ App Installed</span>}</div></header>
 {notice&&<div className="notice" onClick={()=>N('')}>{notice}<button>×</button></div>}
 {tab==='home'&&<><section className="hero"><div><span className="chip">🐾 PILLU IS HERE</span><h2>{now.getHours()<12?'Good Morning':now.getHours()<17?'Good Afternoon':'Good Evening'}, Arpit! ☀️</h2><p>Aaj ka din productive aur positive banate hain!</p><button className="gold" onClick={()=>{S('chat');say('Hello Arpit! Main Windy hoon. Batao, aaj kya karna hai?')}}><Mic size={17}/> Talk to Pillu</button></div><div className={"heroCat expression-"+expression}><img src="/pillu-avatar.png" alt="Pillu AI neko girl"/><small>Pillu AI</small></div></section>
 <section className="widget-manager card"><div><span className="chip">PERSONALIZE HOME</span><h3>My dashboard widgets</h3><p className="muted">Plus se widget add karein, minus se remove. Aapki selection isi device par save rahegi.</p></div><div className="widget-picker">{homeWidgetOptions.map(([id,label])=><button key={id} className={homeWidgets.includes(id)?'widget-option added':'widget-option'} onClick={()=>toggleHomeWidget(id)} aria-label={(homeWidgets.includes(id)?'Remove ':'Add ')+label}><span>{homeWidgets.includes(id)?<Minus size={15}/>:<Plus size={15}/>}</span>{label}</button>)}</div></section>
 <div className="home-widget-grid">{homeWidgets.map(id=><section className="card home-widget-card" key={id}>
 {id==='planner'&&<><div className="widget-card-head"><h3>Planner overview</h3><button className="icon-action" onClick={()=>S('planner')}>Open <ExternalLink size={14}/></button></div><ul className="bullet-list"><li>{tasks.filter(x=>!x.completed).length} open tasks</li><li>{reminders.filter(x=>!x.completed&&x.enabled!==false).length} active reminders</li><li>{events.filter(x=>new Date(x.startsAt)>=new Date()).length} upcoming events</li><li>{plannerNotes.length} saved notes</li></ul></>}
 {id==='tasks'&&<><div className="widget-card-head"><h3>Today's tasks</h3><select className="list-sort" aria-label="Sort home tasks" value={listSort.tasks} onChange={e=>setListSort(s=>({...s,tasks:e.target.value}))}><option value="dateAsc">Due ↑</option><option value="dateDesc">Due ↓</option><option value="titleAsc">A–Z</option><option value="titleDesc">Z–A</option><option value="status">Open first</option></select><button className="icon-action" onClick={()=>{S('planner');PK('task')}}><Plus size={14}/> Add</button></div><ul className="bullet-list">{sortedTasks.filter(t=>!t.completed).slice(0,4).map(t=><li key={t.id}>{t.title}<small>{t.dueDate||'No due date'}</small></li>)}</ul>{!tasks.some(t=>!t.completed)&&<p className="muted">No open tasks. Enjoy your free time!</p>}</>}
 {id==='events'&&<><div className="widget-card-head"><h3>Events today · {dayEvents.length}</h3><select className="list-sort" aria-label="Sort home events" value={listSort.events} onChange={e=>setListSort(s=>({...s,events:e.target.value}))}><option value="dateAsc">Soonest</option><option value="dateDesc">Latest</option><option value="titleAsc">A–Z</option><option value="titleDesc">Z–A</option></select><button className="icon-action" onClick={()=>S('planner')}><CalendarDays size={14}/> Planner</button></div><ul className="bullet-list">{sortItems(dayEvents,listSort.events,'startsAt').map(e=><li key={e.id}>{e.title}<small>{new Date(e.startsAt).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}</small></li>)}</ul>{!dayEvents.length&&<p className="muted">Your calendar is clear today.</p>}</>}
 {id==='reminders'&&<><div className="widget-card-head"><h3>🔔 Upcoming reminders</h3><select className="list-sort" aria-label="Sort home reminders" value={listSort.reminders} onChange={e=>setListSort(s=>({...s,reminders:e.target.value}))}><option value="dateAsc">Soonest</option><option value="dateDesc">Latest</option><option value="titleAsc">A–Z</option><option value="titleDesc">Z–A</option><option value="status">Active first</option></select><button className="icon-action" onClick={()=>{S('planner');PK('reminder')}}><Plus size={14}/> Add</button></div><ul className="bullet-list">{homeUpcomingReminders.slice(0,5).map(r=><li key={r.id}>{r.title}<small>{new Date(r.remindAt).toLocaleString()}</small></li>)}</ul>{!homeUpcomingReminders.length&&<p className="muted">No pending reminders.</p>}</>}
 {id==='notes'&&<><div className="widget-card-head"><h3>Recent notes</h3><select className="list-sort" aria-label="Sort home notes" value={listSort.notes} onChange={e=>setListSort(s=>({...s,notes:e.target.value}))}><option value="dateDesc">Newest</option><option value="dateAsc">Oldest</option><option value="titleAsc">A–Z</option><option value="titleDesc">Z–A</option></select><button className="icon-action" onClick={()=>{S('planner');PK('note')}}><Plus size={14}/> Add</button></div><ul className="bullet-list">{sortedNotes.slice(0,4).map(n=><li key={n.id}>{n.title}<small>{new Date(n.createdAt).toLocaleDateString('en-IN')}</small></li>)}</ul>{!plannerNotes.length&&<p className="muted">No notes saved yet.</p>}</>}
 {id==='daily'&&<><div className="widget-card-head"><h3>Daily companion</h3><span className="widget-status">Ready</span></div><ul className="bullet-list"><li>☀️ Good Morning · 8 AM</li><li>🌸 Good Afternoon · 12 PM</li><li>🐾 Good Evening · 5 PM</li><li>🌙 Good Night · 9 PM</li></ul><label className="toggle"><input type="checkbox" checked={voiceOn} onChange={e=>VO(e.target.checked)}/> Voice greetings & alerts</label></>}
 {id==='quick'&&<><div className="widget-card-head"><h3>Quick actions</h3></div><div className="quick home-quick"><button onClick={()=>S('planner')}><CalendarDays/> Planner</button><button onClick={()=>{S('planner');PK('task')}}><CheckSquare/> Add task</button><button onClick={()=>{S('planner');PK('reminder')}}><Bell/> Reminder</button><button onClick={()=>S('chat')}><MessageCircle/> Ask Pillu</button></div></>}
 <button className="widget-remove" onClick={()=>toggleHomeWidget(id)} aria-label={'Remove '+id+' widget'}><Minus size={14}/> Remove widget</button>
 </section>)}</div>{!homeWidgets.length&&<div className="empty-widgets card"><h3>Your dashboard is empty</h3><p className="muted">Upar plus buttons se apne widgets add karein.</p></div>}</>}
 {tab==='calendar'&&<><section className="card"><div className="calhead"><button onClick={()=>SM(new Date(month.getFullYear(),month.getMonth()-1,1))}>‹</button><h2>{month.toLocaleDateString('en-IN',{month:'long',year:'numeric'})}</h2><button onClick={()=>SM(new Date(month.getFullYear(),month.getMonth()+1,1))}>›</button></div><div className="calgrid">{['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(x=><b>{x}</b>)}{Array.from({length:offset},(_,i)=><span/>)}{Array.from({length:days},(_,i)=>{const d=new Date(month.getFullYear(),month.getMonth(),i+1);const key=dateKey(d);const marked=eventDays.has(d.toDateString());return <button type="button" key={key} aria-label={'Open planner items for '+d.toLocaleDateString('en-IN',{day:'numeric',month:'long',year:'numeric'})} aria-pressed={selectedCalendarDate===key} className={(d.toDateString()===now.toDateString()?'today ':'')+(marked?'hasEvent ':'')+(selectedCalendarDate===key?'selected-date':'')} onClick={ev=>{ev.preventDefault();ev.stopPropagation();setSelectedCalendarDate(key);}}>{i+1}{marked&&<i/>}</button>})}</div>{selectedDayPanel}<div className="self-events-list"><div className="section-head"><h3>My Events</h3><span>{selfMadeEvents.length}</span><select className="list-sort" aria-label="Sort my events" value={listSort.events} onChange={e=>setListSort(s=>({...s,events:e.target.value}))}><option value="dateAsc">Soonest first</option><option value="dateDesc">Latest first</option><option value="titleAsc">Title A–Z</option><option value="titleDesc">Title Z–A</option></select></div>{pageItems(selfMadeEvents,'self-events').map(e=><div className="line" key={'mine'+e.id}><span>📅 {e.title}<small>{new Date(e.startsAt).toLocaleString('en-IN')} · {e.category||'Personal'}</small></span><button onClick={()=>editEvent(e)}>Edit</button><button className="del" onClick={()=>deleteEvent(e.id)}>Delete</button></div>)}{!selfMadeEvents.length&&<p className="muted">Abhi koi self-made event nahi hai. Upar Add Event form se apna event banayein.</p>}{pager(selfMadeEvents,'self-events')}</div></section><section className="card"><h3>Add calendar event</h3><form className="form" onSubmit={addEvent}><input required placeholder="Event title" value={eventTitle} onChange={e=>ET(e.target.value)}/><input required type="datetime-local" value={eventAt} onChange={e=>EA(e.target.value)}/><select value={eventCat} onChange={e=>EC(e.target.value)}><option>Personal</option><option>Work</option><option>Study</option><option>Birthday</option><option>Appointment</option></select><button className="gold"><Plus size={16}/> Save event</button></form></section></>}
 {tab==='planner'&&<section className="planner-page">
 <div className="planner-intro"><div><span className="chip">ONE PLACE · ONE PLAN</span><h2>My Planner</h2><p className="muted">Tasks, reminders, calendar events and notes — connected in one workspace.</p></div><button onClick={()=>load()} disabled={refreshing}><RefreshCw size={16}/> {refreshing?'Syncing…':'Refresh all'}</button></div>
 <div className="planner-stats"><div><b>{tasks.filter(x=>!x.completed).length}</b><span>Open tasks</span></div><div><b>{reminders.filter(x=>!x.completed&&x.enabled!==false).length}</b><span>Active reminders</span></div><div><b>{events.filter(x=>new Date(x.startsAt)>=new Date()).length}</b><span>Upcoming events</span></div><div><b>{plannerNotes.length}</b><span>Notes</span></div></div>
 <div className="planner-create card"><div className="planner-tabs">{[['task','✓ Task'],['reminder','🔔 Reminder'],['event','📅 Event'],['note','📝 Note']].map(([v,l])=><button className={plannerKind===v?'active':''} onClick={()=>PK(v)}>{l}</button>)}</div>
 {plannerKind==='task'&&<form className="form" onSubmit={addTask}><input required value={taskTitle} onChange={e=>TT(e.target.value)} placeholder="What needs to get done?"/><input type="date" value={taskDueDate} onChange={e=>TDU(e.target.value)} aria-label="Task due date"/><div className="row-actions"><button className="gold"><Plus/> {editTaskId?'Update task':'Add task'}</button>{editTaskId&&<button type="button" onClick={()=>{ETI(null);TT('');TDU('');}}>Cancel</button>}</div></form>}
 {plannerKind==='reminder'&&<form className="form" onSubmit={saveReminder}><input required placeholder="Reminder title" value={remTitle} onChange={e=>RT(e.target.value)}/><input required type="datetime-local" value={remAt} onChange={e=>RA(e.target.value)}/><select value={remRepeat} onChange={e=>RR(e.target.value)}><option value="NONE">Once</option><option value="FIVE_MINUTES">Every 5 minutes</option><option value="HOURLY">Every hour</option><option value="DAILY">Daily</option><option value="WEEKLY">Weekly</option></select><input placeholder="Voice message (optional)" value={remVoice} onChange={e=>RV(e.target.value)}/><select value={plannerReminderLink} onChange={e=>PRL(e.target.value)}><option value="">No linked item</option><optgroup label="Tasks">{tasks.map(t=><option value={'task:'+t.id}>{t.title}</option>)}</optgroup><optgroup label="Calendar events">{events.map(ev=><option value={'event:'+ev.id}>{ev.title}</option>)}</optgroup></select><button className="gold"><Plus/> {editReminderId?'Update':'Add reminder'}</button></form>}
 {plannerKind==='event'&&<form className="form" onSubmit={addEvent}><input required placeholder="Event title" value={eventTitle} onChange={e=>ET(e.target.value)}/><input required type="datetime-local" value={eventAt} onChange={e=>EA(e.target.value)}/><select value={eventCat} onChange={e=>EC(e.target.value)}><option>Personal</option><option>Work</option><option>Study</option><option>Birthday</option><option>Appointment</option></select><div className="row-actions"><button className="gold"><Plus/> {editEventId?'Update event':'Add event'}</button>{editEventId&&<button type="button" onClick={()=>{EEI(null);ET('');EA('');EC('Personal');}}>Cancel</button>}</div></form>}
 {plannerKind==='note'&&<form className="form planner-note-form" onSubmit={async e=>{e.preventDefault();try{const saved=await api(plannerNoteEdit?'/api/notes/'+plannerNoteEdit:'/api/notes',{method:plannerNoteEdit?'PUT':'POST',body:JSON.stringify({title:plannerNoteTitle,content:plannerNoteContent,linkedType:plannerNoteLink.split(':')[0]||'',linkedId:plannerNoteLink.split(':')[1]||'',reminderAt:plannerNoteReminderAt?new Date(plannerNoteReminderAt).toISOString():''})});PNT('');PNC('');PNL('');PNRA('');PRL('');PNE(null);await load({silent:true});N(plannerNoteEdit?'Note updated.':'Note saved.');}catch(err){N('Note save failed: '+err.message);}}}><input required placeholder="Note title" value={plannerNoteTitle} onChange={e=>PNT(e.target.value)}/><textarea placeholder="Write details, ideas, links or meeting notes…" value={plannerNoteContent} onChange={e=>PNC(e.target.value)}/><label className="muted">Optional note notification time<input type="datetime-local" value={plannerNoteReminderAt} onChange={e=>PNRA(e.target.value)}/></label><select value={plannerNoteLink} onChange={e=>PNL(e.target.value)}><option value="">No linked item</option><optgroup label="Tasks">{tasks.map(t=><option value={'task:'+t.id}>{t.title}</option>)}</optgroup><optgroup label="Calendar events">{events.map(ev=><option value={'event:'+ev.id}>{ev.title}</option>)}</optgroup></select><div className="row-actions"><button className="gold"><Plus/> {plannerNoteEdit?'Update note':'Save note'}</button>{plannerNoteEdit&&<button type="button" onClick={()=>{PNE(null);PNL('');PNRA('');PNT('');PNC('');}}>Cancel</button>}</div></form>}
 </div>
 <div className="planner-columns">
 <section className="card planner-data-card tasks-card"><div className="section-head"><h3>Tasks</h3><span>{tasks.length}</span><button className="gold" type="button" onClick={()=>{ETI(null);TT("");TDU("");PK("task");document.querySelector(".planner-create")?.scrollIntoView({behavior:"smooth",block:"center"});}}>＋ Add task</button><select className="list-sort" aria-label="Sort tasks" value={listSort.tasks} onChange={e=>setListSort(s=>({...s,tasks:e.target.value}))}><option value="dateAsc">Due date ↑</option><option value="dateDesc">Due date ↓</option><option value="titleAsc">Title A–Z</option><option value="titleDesc">Title Z–A</option><option value="status">Open first</option></select></div>{pageItems(sortedTasks,'tasks').map(t=><div className="line" key={'t'+t.id}><button className="check" aria-label={t.completed?'Reopen task':'Mark task done'} onClick={async()=>{try{await api('/api/tasks/'+t.id+'/toggle',{method:'PATCH'});await load({silent:true});N(t.completed?'Task reopened.':'Task marked done.');}catch(e){N('Task update failed: '+e.message);}}}>{t.completed?'✓':'○'}</button><span className={t.completed?'done':''}>{t.title}<small>{t.dueDate||'No due date'} · {t.completed?'Done':'Open'}</small></span>{!t.completed&&<select className="snooze-select" aria-label="Snooze task" defaultValue="" onChange={e=>{const n=Number(e.target.value);if(n)snoozeTask(t,n);e.target.value='';}}><option value="" disabled>Snooze</option>{[1,5,10,15,30,60,120].map(n=><option key={n} value={n}>{n} min</option>)}</select>}<button onClick={()=>editTask(t)}>Edit</button><button className="del" onClick={()=>deleteTask(t.id)}>Delete</button></div>)}{!tasks.length&&<p className="muted">No tasks yet.</p>}{pager(sortedTasks,'tasks')}</section>
 <section className="card planner-data-card reminders-card"><div className="section-head"><h3>🔔 Reminders</h3><span>{reminders.length}</span><button className="gold" type="button" onClick={()=>{ERI(null);RT("");RA("");RV("");RR("NONE");PRL("");PK("reminder");document.querySelector(".planner-create")?.scrollIntoView({behavior:"smooth",block:"center"});}}>＋ Add reminder</button><select className="list-sort" aria-label="Sort reminders" value={listSort.reminders} onChange={e=>setListSort(s=>({...s,reminders:e.target.value}))}><option value="dateAsc">Upcoming first</option><option value="dateDesc">Latest first</option><option value="titleAsc">Title A–Z</option><option value="titleDesc">Title Z–A</option><option value="status">Active first</option></select></div>{pageItems(sortedReminders,'reminders').map(r=><div className="line" key={'r'+r.id}><span>🔔 {r.title}<small>{new Date(r.remindAt).toLocaleString()} · {r.repeatType||'Once'} · {r.completed?'Done':r.enabled===false?'Paused':'Active'}{r.linkedType?' · linked '+r.linkedType+' #'+r.linkedId:''}</small></span><button className={r.completed?'':'done-action'} onClick={()=>completeReminder(r.id)}>{r.completed?'Undo':'✓ Done'}</button>{!r.completed&&<select className="snooze-select" aria-label="Snooze reminder" defaultValue="" onChange={e=>{const n=Number(e.target.value);if(n)snoozeReminder(r,n);e.target.value='';}}><option value="" disabled>Snooze</option>{[1,5,10,15,30,60,120].map(n=><option key={n} value={n}>{n} min</option>)}</select>}<button onClick={()=>editReminder(r)}>Edit</button><button className="del" onClick={()=>deleteReminder(r.id)}>×</button></div>)}{!reminders.length&&<p className="muted">No reminders yet.</p>}{pager(sortedReminders,'reminders')}</section>
 <section className="card planner-data-card calendar-card"><div className="section-head"><h3>Calendar</h3><span>{events.length}</span><button className="gold" type="button" onClick={()=>{EEI(null);ET("");EA(selectedCalendarDate?selectedCalendarDate+"T09:00":"");EC("Personal");PK("event");document.querySelector(".planner-create")?.scrollIntoView({behavior:"smooth",block:"center"});}}>＋ Add event</button></div><div className="calhead"><button onClick={()=>SM(new Date(month.getFullYear(),month.getMonth()-1,1))}>‹</button><b>{month.toLocaleDateString('en-IN',{month:'long',year:'numeric'})}</b><button onClick={()=>SM(new Date(month.getFullYear(),month.getMonth()+1,1))}>›</button></div><div className="calgrid">{['S','M','T','W','T','F','S'].map(x=><b>{x}</b>)}{Array.from({length:offset},(_,i)=><span/>)}{Array.from({length:days},(_,i)=>{const d=new Date(month.getFullYear(),month.getMonth(),i+1);const key=dateKey(d);const marked=eventDays.has(d.toDateString());return <button type="button" key={key} aria-label={'Open planner items for '+d.toLocaleDateString('en-IN',{day:'numeric',month:'long',year:'numeric'})} aria-pressed={selectedCalendarDate===key} className={(d.toDateString()===now.toDateString()?'today ':'')+(marked?'hasEvent ':'')+(selectedCalendarDate===key?'selected-date':'')} onClick={ev=>{ev.preventDefault();ev.stopPropagation();setSelectedCalendarDate(key);}}>{i+1}{marked&&<i/>}</button>})}</div>{selectedDayPanel}</section>
 <section className="card planner-data-card notes-card"><div className="section-head"><h3>📝 Notes</h3><span>{plannerNotes.length}</span><button className="gold" type="button" onClick={()=>{PNE(null);PNT('');PNC('');PNRA('');PNL('');PK('note');document.querySelector('.planner-create')?.scrollIntoView({behavior:'smooth',block:'center'});}}>＋ Add note</button><select className="list-sort" aria-label="Sort notes" value={listSort.notes} onChange={e=>setListSort(s=>({...s,notes:e.target.value}))}><option value="dateDesc">Newest first</option><option value="dateAsc">Oldest first</option><option value="titleAsc">Title A–Z</option><option value="titleDesc">Title Z–A</option></select></div>{pageItems(sortedNotes,'notes').map(n=><div className="planner-note" key={'n'+n.id}><b>{n.title}</b>{n.linkedType&&<small className="planner-linked">Linked to {n.linkedType} #{n.linkedId}</small>}<p>{n.content}</p><div className="row-actions"><button onClick={()=>{PNE(n.id);PNT(n.title);PNC(n.content||'');PNRA(n.reminderAt?toLocalDateTimeValue(n.reminderAt):'');PNL(n.linkedType&&n.linkedId?n.linkedType+':'+n.linkedId:'');PK('note');window.scrollTo({top:0,behavior:'smooth'});}}>Edit</button><button className="del" onClick={async()=>{try{await api('/api/notes/'+n.id,{method:'DELETE'});await load({silent:true});N('Note deleted.');}catch(err){N('Note delete failed: '+err.message);}}}>Delete</button></div></div>)}{!plannerNotes.length&&<p className="muted">No notes yet. Save ideas and meeting details here.</p>}{pager(sortedNotes,'notes')}</section>
 </div>
 </section>}
 {tab==='utility'&&<section className="utility-hub"><div className="planner-intro"><div><span className="chip">TOOLS · SHORTCUTS · FOCUS</span><h2>Utility Hub</h2><p className="muted">Useful everyday tools, saved locally on this device.</p></div></div><div className="utility-grid"><section className="card"><h3><ExternalLink size={17}/> Quick Launcher</h3><p className="muted">Frequently used websites — open in a new tab.</p><div className="launcher-grid">{[['Google','https://google.com'],['YouTube','https://youtube.com'],['Gmail','https://mail.google.com'],['Google Drive','https://drive.google.com'],['ChatGPT','https://chatgpt.com'],['GitHub','https://github.com']].map(([name,url])=><button key={name} onClick={()=>window.open(url,'_blank','noopener,noreferrer')}><ExternalLink size={15}/>{name}</button>)}</div></section><section className="card"><h3><Timer size={17}/> Focus Timer</h3><p className="muted">Pomodoro-style focus session. Keep this tab open while running.</p><div className="focus-clock">{String(Math.floor(focusSeconds/60)).padStart(2,'0')}:{String(focusSeconds%60).padStart(2,'0')}</div><div className="focus-controls"><label>Minutes<select value={focusMinutes} disabled={focusRunning} onChange={e=>{const n=Number(e.target.value);FMIN(n);FSEC(n*60);}}><option value={15}>15 min</option><option value={25}>25 min</option><option value={30}>30 min</option><option value={45}>45 min</option><option value={60}>60 min</option></select></label><button className="gold" onClick={()=>{if(focusSeconds===0)FSEC(focusMinutes*60);FRUN(!focusRunning);}}>{focusRunning?<Pause size={16}/>:<Play size={16}/>} {focusRunning?'Pause':'Start'}</button><button onClick={()=>{FRUN(false);FSEC(focusMinutes*60);}}><RotateCcw size={16}/> Reset</button></div></section><section className="card"><h3><Bookmark size={17}/> Bookmarks Manager</h3><form className="form" onSubmit={addBookmark}><input required placeholder="Bookmark name" value={bookmarkTitle} onChange={e=>BT(e.target.value)}/><input required placeholder="Website URL (e.g. example.com)" value={bookmarkUrl} onChange={e=>BU(e.target.value)}/><button className="gold"><Plus size={16}/> Save bookmark</button></form>{bookmarks.map(b=><div className="line" key={b.id}><span>{b.title}<small>{b.url}</small></span><button onClick={()=>window.open(b.url,'_blank','noopener,noreferrer')}>Open</button><button className="del" onClick={()=>SB(old=>old.filter(x=>x.id!==b.id))}>×</button></div>)}{!bookmarks.length&&<p className="muted">No bookmarks yet.</p>}</section><section className="card"><h3><Clipboard size={17}/> Clipboard Manager</h3><form className="form" onSubmit={addClip}><textarea rows="3" value={clipText} onChange={e=>CT(e.target.value)} placeholder="Paste text or a link to save it here…"/><button className="gold"><Plus size={16}/> Save clip</button></form><p className="muted">Saved clips are stored locally in this browser. This does not read your system clipboard automatically.</p>{clips.map(item=><div className="clip-item" key={item.id}><p>{item.text}</p><small>{new Date(item.createdAt).toLocaleString()}</small><div className="row-actions"><button onClick={()=>copyClip(item.text)}><Copy size={14}/> Copy</button><button className="del" onClick={()=>SC(old=>old.filter(x=>x.id!==item.id))}>Delete</button></div></div>)}{!clips.length&&<p className="muted">No saved clips yet.</p>}</section></div></section>}
 {tab==='chat'&&<section className="card chat"><div className="muted">Voice commands: “add task Submit assignment” · “remember I prefer Hindi” · “remind me to call home at 2026-12-11 18:30” · “add event Team meeting at 2026-12-12 11:00”</div><input className="search-input" aria-label="Search chat history" value={chatHistorySearch} onChange={e=>setChatHistorySearch(e.target.value)} placeholder="🔎 Search chat history…"/><div className="chatlog">{messages.filter(m=>!chatHistorySearch.trim()||String(m.content||"").toLowerCase().includes(chatHistorySearch.trim().toLowerCase())||String(m.role||"").toLowerCase().includes(chatHistorySearch.trim().toLowerCase())).map((m,i)=><div className={'bubble '+m.role} key={m.id||i}>{m.role==='assistant'?'🐾 ':''}{m.content}{m.role==='assistant'&&<button onClick={()=>say(m.content)}><Volume2 size={15}/></button>}</div>)}{chatHistorySearch.trim()&&!messages.some(m=>String(m.content||"").toLowerCase().includes(chatHistorySearch.trim().toLowerCase())||String(m.role||"").toLowerCase().includes(chatHistorySearch.trim().toLowerCase()))&&<p className="muted">No matching chat messages found.</p>}{busy&&<p>Pillu is thinking…</p>}</div><div className="voicebar"><button className={continuousVoice?"voice-active":""} onClick={continuousVoice?stopContinuous:startContinuous}>{continuousVoice?"■ Stop continuous voice":"🎙 Start continuous voice"}</button><span>{listening?"Pillu sun rahi hai…":"Voice mode " + (continuousVoice?"ON":"OFF")}</span></div><div className="compose"><button onClick={listen}><Mic/></button><input value={input} onChange={e=>I(e.target.value)} onKeyDown={e=>e.key==='Enter'&&send() } placeholder="Type or speak to Pillu…"/><button onClick={()=>send()}><Send/></button></div></section>}
 {tab==='reminders'&&<section className="card">
 <div className="reminder-top"><div><h2>Reminder Center</h2><p className="muted">Manage reminders and test Windows desktop and Android notifications.</p></div><button onClick={()=>load()} disabled={refreshing}><RefreshCw size={16}/> {refreshing?'Refreshing…':'Refresh'}</button><button onClick={addSampleReminders}>＋ Add sample check-ins</button><button className="gold" onClick={testNotification}>🖥️ Test Desktop Notification</button><button onClick={testReminderSound}>🔔 Test Sound + Voice</button></div>
 <div className="grid"><div className="card"><h3>Desktop & mobile notification setup</h3><p className="muted">Permission: {notifPermission} · Push subscriptions: {pushStatus.subscriptions||0}</p><button onClick={enableNotifications}>Allow notifications</button><button onClick={subscribePush}>Enable background mobile push</button><button onClick={testBackgroundPush}>Send server push test</button></div>
 <div className="card"><h3>Sound & voice</h3><label className="toggle"><input type="checkbox" checked={voiceOn} onChange={e=>VO(e.target.checked)}/> Pillu voice announcements</label><label>Ringtone<select value={ringtone} onChange={e=>{RTONE(e.target.value);RURL('');}}><option value="chime">Soft chime</option><option value="custom">Custom audio file</option></select></label><label>Upload / preview on web<input type="file" accept="audio/*" onChange={chooseRingtone}/></label>{ringtoneUrl&&<audio controls src={ringtoneUrl}/>}<button type="button" onClick={chooseNativeRingtone}>Choose ringtone from Android</button>{nativeRingtoneName&&<p className="muted">Android ringtone: {nativeRingtoneName}</p>}<button onClick={testReminderSound}>▶ Preview ringtone + voice</button></div></div>
 <h3>{editReminderId?'Edit reminder':'Create reminder'}</h3><form className="form" onSubmit={saveReminder}>
 <input required placeholder="Reminder title" value={remTitle} onChange={e=>RT(e.target.value)}/><input required type="datetime-local" value={remAt} onChange={e=>RA(e.target.value)}/>
 <select value={remRepeat} onChange={e=>RR(e.target.value)}><option value="NONE">Do not repeat</option><option value="HOURLY">Every hour</option><option value="DAILY">Every day</option><option value="WEEKLY">Every week</option></select>
 <input placeholder="Voice announcement (optional)" value={remVoice} onChange={e=>RV(e.target.value)}/>
 <div className="row-actions"><button className="gold"><Plus/> {editReminderId?'Update reminder':'Save reminder'}</button>{editReminderId&&<button type="button" onClick={()=>{ERI(null);RT('');RA('');RR('NONE');RV('');}}>Cancel edit</button>}</div></form>
 <div className="section-head"><h3>Saved reminders · {reminders.length}</h3><select className="list-sort" aria-label="Sort reminders" value={listSort.reminders} onChange={e=>setListSort(s=>({...s,reminders:e.target.value}))}><option value="dateAsc">Upcoming first</option><option value="dateDesc">Latest first</option><option value="titleAsc">Title A–Z</option><option value="titleDesc">Title Z–A</option><option value="status">Active first</option></select></div><p className="muted">Auto-sync every 60 seconds while this page is open. Use Refresh to sync immediately.</p>{sortedReminders.map(r=><div className="line reminder-row" key={r.id}><span>🔔 <b>{r.title}</b><small>{new Date(r.remindAt).toLocaleString()} · {r.repeatType||'Once'} · {r.completed?'Completed':r.enabled===false?'Paused':'Active'}</small></span><button onClick={()=>completeReminder(r.id)}>{r.completed?'Undo':'Done'}</button><button onClick={()=>toggleReminder(r)}>{r.enabled===false?'Enable':'Pause'}</button><button onClick={()=>editReminder(r)}>Edit</button><button className="del" onClick={()=>deleteReminder(r.id)}>×</button></div>)}{!reminders.length&&<p className="muted">No reminders yet. Create your first one above.</p>}
 </section>}
 {tab==='tasks'&&<section className="card"><div className="section-head"><h3>Tasks</h3><select className="list-sort" aria-label="Sort tasks" value={listSort.tasks} onChange={e=>setListSort(s=>({...s,tasks:e.target.value}))}><option value="dateAsc">Due date ↑</option><option value="dateDesc">Due date ↓</option><option value="titleAsc">Title A–Z</option><option value="titleDesc">Title Z–A</option><option value="status">Open first</option></select></div><h3>Add a task</h3><form className="form" onSubmit={addTask}><input required value={taskTitle} onChange={e=>TT(e.target.value)} placeholder="What do you need to do?"/><input type="date" value={taskDueDate} onChange={e=>TDU(e.target.value)} aria-label="Task due date"/><button className="gold"><Plus/> Add task</button></form>{sortedTasks.map(t=><div className="line" key={t.id}><button className="check" onClick={()=>api('/api/tasks/'+t.id+'/toggle',{method:'PATCH'}).then(load)}>{t.completed?'✓':'○'}</button><span className={t.completed?'done':''}>{t.title}</span><button className="del" onClick={()=>api('/api/tasks/'+t.id,{method:'DELETE'}).then(load)}>×</button></div>)}</section>}
 {tab==='notes'&&<section className="card"><h3>Personal notes</h3><textarea value={note} onChange={e=>{NOTE(e.target.value);localStorage.setItem('pillu-note',e.target.value)}} placeholder="Write your thoughts, ideas and notes…"/><p className="muted">Notes are saved in this browser on this device.</p></section>} 
 {tab==='memory'&&<section className="card"><h3>🧠 Pillu ki long-term memory</h3><p className="muted">Yahan save ki gayi baatein Pillu future AI conversations mein context ke roop mein use karegi.</p><form className="form" onSubmit={addMemory}><input required value={memoryText} onChange={e=>MT(e.target.value)} placeholder="Example: I prefer Hindi conversations"/><button className="gold"><Plus/> Save memory</button></form>{memories.map(m=><div className="line" key={m.id}><span>{m.content}<small>{m.category} · {new Date(m.createdAt).toLocaleDateString()}</small></span><button className="del" onClick={()=>deleteMemory(m.id)}>×</button></div>)}{!memories.length&&<p className="muted">Abhi koi saved memory nahi hai.</p>}<p className="muted">Voice/text command: <b>“Remember I prefer Hindi”</b> (ya “Yaad rakhna, mujhe Hindi pasand hai”).</p></section>}
 {tab==='settings'&&<section className="notification-center">
  <div className="notification-heading"><div><span className="chip">PILLU CONTROLS</span><h2>Notification & Sound Center</h2><p className="muted">Desktop, Android push, ringtone, voice aur Bluetooth preferences ek jagah.</p></div><span className="permission-pill">{notifPermission}</span></div>
  <div className="notification-grid">
   <div className="card"><h3>🖥️ Desktop notifications</h3><p className="muted">{window.pilluDesktop?.isElectron?'Windows EXE · independent background helper + native Windows toast.':'Windows / desktop browser par instant test.'}</p><div className="settingsrow"><div><b>{window.pilluDesktop?.isElectron?'Windows background helper':'Browser permission'}</b><small>{window.pilluDesktop?.isElectron?(localStorage.getItem('pillu-desktop-notifications-enabled')==='true'?'Enabled · starts with Windows':'Not enabled'):notifPermission}</small></div><button className="gold" onClick={enableNotifications}>Enable background alerts</button></div><button className="gold" onClick={testNotification}>🧪 Test desktop notification</button>{window.pilluDesktop?.isElectron&&<><p className="muted">EXE window aur tray dono close hone par bhi helper background mein reminders, tasks (09:00), calendar events aur dated notes check karega. Windows login par helper auto-start hoga. PC on aur internet connected hona zaroori hai.</p><button onClick={async()=>{try{await window.pilluDesktop.disableBackground();localStorage.setItem('pillu-desktop-notifications-enabled','false');N('Windows background alerts stopped.');}catch(e){N('Stop failed: '+e.message);}}}>Stop background alerts</button></>}</div>
   <div className="card"><h3>📱 Mobile push notifications</h3><p className="muted">Android Chrome PWA ya native Android app.</p><p className="muted">Server: {pushStatus.configured?'VAPID configured':'VAPID keys missing'} · Devices: {pushStatus.subscriptions??0}</p><div className="row-actions"><button className="gold" onClick={subscribePush}>Enable background push</button><button onClick={testMobileNotification}>Test mobile notification</button></div><button onClick={testBackgroundPush}>Test server push delivery</button></div>
   <div className="card"><h3>🔔 Ringtone & sound</h3><label className="toggle"><input type="checkbox" checked={soundOn} onChange={e=>SO(e.target.checked)}/> Notification sound enabled</label><label>Ringtone<select value={ringtone} onChange={e=>{RTONE(e.target.value);RURL('');}}><option value="chime">Soft Pillu chime</option><option value="custom">Custom audio file</option></select></label><label>Upload custom ringtone<input type="file" accept="audio/*" onChange={chooseRingtone}/></label>{ringtoneUrl&&<audio className="ringtone-preview" controls src={ringtoneUrl}/>}<button onClick={chooseNativeRingtone}>Choose ringtone on Android</button>{nativeRingtoneName&&<p className="muted">Selected Android ringtone: {nativeRingtoneName}</p>}<button className="gold" onClick={testReminderSound}>▶ Test ringtone + notification + voice</button></div>
   <div className="card voice-style-card"><h3>🎭 Anime-inspired character voice</h3><p className="muted">Pillu ko apni pasand ki voice personality dein.</p><div className="voice-style-options"><button type="button" className={voiceStyle==='anime-girl'?'voice-choice selected':'voice-choice'} onClick={()=>{VSTYLE('anime-girl');localStorage.setItem('pillu-voice-style','anime-girl');say('Konnichiwa! Main Windy hoon. Chalo aaj kuch naya karte hain!');}}>🌸 Anime Girl <small>Bright · soft · expressive</small></button><button type="button" className={voiceStyle==='anime-boy'?'voice-choice selected':'voice-choice'} onClick={()=>{VSTYLE('anime-boy');localStorage.setItem('pillu-voice-style','anime-boy');say('Hey! Main Windy hoon. Batao, aaj kya plan hai?');}}>⚡ Anime Boy <small>Warm · calm · confident</small></button></div><p className="muted">Actual voice browser/device ke installed Hindi voices par depend karti hai; anime-style pitch aur tone apply hota hai, custom anime actor voice nahi.</p><button className="gold" onClick={()=>say(voiceStyle==='anime-girl'?'Hello! Main Windy hoon. Tumhari AI companion.':'Hello! Main Windy hoon. Main tumhari help ke liye ready hoon.')}>▶ Preview selected voice</button></div>
   <div className="card"><h3>🗣️ Pillu voice</h3><label className="toggle"><input type="checkbox" checked={voiceOn} onChange={e=>VO(e.target.checked)}/> Speak reminder messages</label><p className="muted">Voice alerts browser/app open hone par bolenge. Background OS notification mein voice guaranteed nahi hoti.</p><button onClick={async()=>{if(!voiceOn){N('Pehle voice checkbox enable karein.');return;}const text='Hello! Main Windy hoon. Ye tumhara voice test hai.';if(window.pilluDesktop?.isElectron){try{await window.pilluDesktop.testVoice(text,voiceStyle);N('Windows voice test start ho gaya.');}catch(err){N('Voice test fail: '+(err.message||'Windows speech error'));}}else say(text);}}>🎙 Test voice</button></div>
   <div className="card bluetooth-card"><h3>🔵 Bluetooth-only alerts</h3><label className="toggle"><input type="checkbox" checked={bluetoothOnly} onChange={e=>BTO(e.target.checked)}/> Play Pillu sound/voice only while Bluetooth is connected</label><p className="muted">Selected device: {bluetoothDevice?.name||'Not selected'} · {bluetoothConnected?'Connected':'Not connected'}</p><button onClick={connectBluetoothDevice}>Select & connect Bluetooth device</button><p className="muted">Limitation: Web Bluetooth works with supported BLE/GATT devices while this page is active. It generally cannot detect classic Bluetooth headphones, and this browser-side gate does not block server push notifications while the app is closed.</p></div>
  </div>
  <div className="card companion-bridge-card"><div className="section-head"><h3>🌌 Dreamoria Character Companion</h3><span className="permission-pill">{activeCompanion?.name||'Not linked'}</span></div><p className="muted">Dreamoria mein jis character ke saath tumne RP kiya hai, use Pillu AI ke greetings, reminders, tasks aur event notifications ka companion banao.</p><label>Dreamoria URL<input value={dreamoriaUrl} onChange={e=>setDreamoriaUrl(e.target.value)} placeholder="https://dreamoria.onrender.com"/></label><div className="grid"><label>Dreamoria username<input autoComplete="username" value={dreamoriaUsername} onChange={e=>setDreamoriaUsername(e.target.value)} placeholder="Dreamoria username"/></label><label>Dreamoria password<input type="password" autoComplete="current-password" value={dreamoriaPassword} onChange={e=>setDreamoriaPassword(e.target.value)} placeholder="Dreamoria password (not saved)"/></label></div><div className="row-actions"><button className="gold" onClick={loginDreamoria} disabled={dreamoriaLoginBusy}>{dreamoriaLoginBusy?'Signing in…':'Sign in & load RP characters'}</button><button onClick={loadDreamoriaCharacters} disabled={dreamoriaBusy}>{dreamoriaBusy?'Loading…':'Refresh characters'}</button></div>{dreamoriaCharacters.length>0&&<><label>Search RP characters<input className="search-input" value={dreamoriaCharacterSearch} onChange={e=>setDreamoriaCharacterSearch(e.target.value)} placeholder="🔎 Search by character or session name…"/></label><label>Roleplay character<select value={selectedDreamoriaCharacter} onChange={e=>setSelectedDreamoriaCharacter(e.target.value)}>{dreamoriaCharacters.filter(character=>!dreamoriaCharacterSearch.trim()||String(character.name||"").toLowerCase().includes(dreamoriaCharacterSearch.trim().toLowerCase())||String(character.sessionTitle||"").toLowerCase().includes(dreamoriaCharacterSearch.trim().toLowerCase())).map(character=><option key={character.characterId} value={character.characterId}>{character.name} · {character.sessionTitle||'Roleplay'}</option>)}</select></label><button className="gold" onClick={syncDreamoriaCompanion}>✨ Use this character in Pillu</button><label className="line" style={{alignItems:"center",gap:10}}><span><b>🔔 Dreamoria roleplay alerts</b><small>Show this character’s new replies and NPC activity in Pillu.</small></span><input type="checkbox" checked={dreamoriaAlertsEnabled} onChange={e=>{setDreamoriaAlertsEnabled(e.target.checked);localStorage.setItem("pillu-dreamoria-alerts",String(e.target.checked));}}/></label></>}{activeCompanion&&<div className="line"><span><b>{activeCompanion.name}</b><small>{activeCompanion.role||'Dreamoria character'} · {activeCompanion.sourceSession||'Linked companion'} · {activeCompanion.voiceStyle||'anime-girl'} voice style</small></span><button onClick={async()=>{try{await api('/api/companion',{method:'DELETE'});setActiveCompanion(null);localStorage.removeItem('pillu-companion');N('Dreamoria companion unlinked.');}catch(error){N('Unlink failed: '+error.message);}}}>Unlink</button></div>}<p className="muted">Voice character ke gender ke hisaab se anime-style Hindi TTS choose hoti hai; exact anime voice actor clone nahi hota. Background push mein character ka naam aur dialogue aayega; voice playback app/device ke background support par depend karti hai.</p></div>
  <p className="muted">Android par Chrome menu → Install app / Add to Home screen karke Pillu install karein. Browser aur Android system settings mein notifications allow honi chahiye.</p>
  <p className="muted"><b>Background:</b> Backend scheduler Web Push bhej sakta hai jab device subscribed ho. Browser band hone par Pillu ki voice playback guaranteed nahi; Android notification sound use hoga.</p>
 </section>}
 <footer className="app-footer"><div className="footer-brand"><span className="footer-paw">🐾</span><div><b>Pillu AI</b><small>Your personal neko companion</small></div></div><div className="footer-links"><button onClick={()=>{S('home');window.scrollTo({top:0,behavior:'smooth'});}}>Home</button><button onClick={()=>{S('planner');window.scrollTo({top:0,behavior:'smooth'});}}>Planner</button><button onClick={()=>{S('chat');window.scrollTo({top:0,behavior:'smooth'});}}>Chat</button><button onClick={()=>{S('settings');window.scrollTo({top:0,behavior:'smooth'});}}>Settings</button></div><small className="footer-copy">© Pillu AI · Made with ♡</small></footer></main>{showBackToTop&&<button type="button" className="back-to-top" aria-label="Back to top" title="Back to top" onClick={()=>window.scrollTo({top:0,behavior:'smooth'})}><ArrowUp size={20}/><span>Top</span></button>}</div>
}