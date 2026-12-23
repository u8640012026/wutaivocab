import WebSocket from 'ws';
import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';

// Isolated local preview only. Never run against a cloud endpoint.
const base='http://127.0.0.1:'+Number(process.env.WUTAI_CLAW_PREVIEW_PORT || 4187);
const pin=process.env.WUTAI_CLAW_TEST_PIN;
assert.ok(pin,'Set WUTAI_CLAW_TEST_PIN from a fresh local preview');
const sockets=[];
const rooms=[];
const deck=Array.from({length:10},()=>({zh:'QA',options:['A','B','C','D'],answer:0,frenzy:true}));
async function request(path,body,expected=201){
  const res=await fetch(base+'/claw-api/'+path,{method:'POST',headers:{origin:base,'content-type':'application/json'},body:JSON.stringify(body)});
  const data=await res.json();
  assert.equal(res.status,expected,JSON.stringify(data.error));
  return data;
}
async function waitFor(fn,limit=5000){
  const end=Date.now()+limit;
  while(!fn()){assert.ok(Date.now()<end,'Timeout: '+fn);await delay(25)}
}
async function connect({code,key},role){
  const query=new URLSearchParams({room:code,key,remote:role==='teacher'?'1':'0'});
  const ws=new WebSocket(base.replace('http','ws')+'/claw-api/socket?'+query,{origin:base});
  const record={role,count:0,bytes:0,send(type,args={}){ws.send(JSON.stringify({type,serial:record.state.serial,...args}))},ws};
  sockets.push(record);
  ws.on('message',data=>{record.count++;record.bytes+=data.length;record.state=JSON.parse(data.toString())});
  ws.on('close',code=>{record.closed=code});
  await waitFor(()=>record.state);
  return record;
}
try {
  for(let i=0;i<2;i++){
    // A single test IP has a 50 joins/minute admission limit.
    if(i===1) await delay(61000);
    const cred=await request('create',{deck,pin,grouping:'split',duration:15});
    const teacher=await connect(cred,'teacher');
    const view=await connect({code:cred.code,key:cred.viewer},'screen');
    const students=[];
    rooms.push({teacher,view,students});
    for(let j=0;j<30;j++){
      const team=j%2?'blue':'red';
      const student=await request('join',{code:cred.code,invite:teacher.state.invites[team],name:'QA'+(j+1)});
      students.push(await connect(student,j<2?'active':'waiting'));
    }
    await waitFor(()=>teacher.state.count.blue===15);
    assert.equal(teacher.state.count.red,15);
  }
  const limit=await request('create',{pin,deck},429);
  assert.equal(limit.error,'full');
  console.log('PASS third room refused, first two have 15+15 each');
  for(const r of rooms)r.teacher.send('start');
  await waitFor(()=>rooms.every(r=>r.students[0].state.canMove&&r.students[1].state.canMove),7500);
  await delay(600);
  for(const s of sockets){s.count=0;s.bytes=0}
  const begin=Date.now();
  let sent=0;
  for(let i=0;i<80;i++){
    for(const r of rooms)for(const p of r.students.slice(0,2)){
      p.send('move',{x:Math.sin(i/9),z:Math.cos(i/9)});sent++;
    }
    await delay(64);
  }
  const duration=(Date.now()-begin)/1000;
  const report={seconds:duration,inputs:sent};
  for(const role of ['teacher','screen','active','waiting']){
    const players=sockets.filter(s=>s.role===role);
    report[role]={clients:players.length,frames:players.reduce((n,p)=>n+p.count,0),bytes:players.reduce((n,p)=>n+p.bytes,0)};
  }
  console.log(JSON.stringify(report));
  assert.equal(report.waiting.frames,0);
  assert.ok(report.screen.frames>0&&report.active.frames>0);
  assert.ok(sockets.every(s=>!s.closed));
  if(process.env.WUTAI_CLAW_IDLE_TEST==='yes'){
    const room=rooms.pop();
    const expiry=room.teacher.state.expires;
    console.log('Testing idle room while all 30 sockets stay connected');
    for(const r of rooms){r.teacher.send('end');await waitFor(()=>r.teacher.state.phase==='finished');r.teacher.send('close')}
    await waitFor(()=>room.teacher.state.expireSoon,255000);
    console.log('PASS received 60-second warning');
    await waitFor(()=>!!room.teacher.closed,64000);
    assert.equal(room.teacher.closed,4004);
    assert.ok(Math.abs(Date.now()-expiry)<2500);
    await waitFor(()=>room.students.every(s=>s.closed===4004));
    console.log('PASS idle room expired with 30 online; all sockets closed');
  }
} finally {
  for(const r of rooms){
    if(!r.teacher.closed){
      r.teacher.send('end');
      await waitFor(()=>r.teacher.state.phase==='finished'||r.teacher.closed);
      if(!r.teacher.closed)r.teacher.send('close');
    }
  }
  await delay(300);
  for(const s of sockets)s.ws.close();
}
