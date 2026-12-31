import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ClawRoom } from './claw-room.mjs';
import { EXIT } from '../src/features/teaching/claw/clawRules.js';

function prepare(options={},count=2) {
  const deck=Array.from({length:10},(_,i)=>({zh:'題目 '+i,en:'Test '+i,options:['book','pen','ruler','pie'],answer:0,...(i===0?options:{})}));
  const room=ClawRoom.create({deck,grouping:'split',duration:10});
  const teacher=room.identify(room.teacher);
  const controls=Array.from({length:count},(_,i)=>{
    const who=room.identify(room.join(room.invites[i%2?'blue':'red'], 'student'+i));
    room.markOnline(who.player,true);
    return who;
  });
  let now=room.last;
  const step=ms=>room.tick(now+=ms);
  const send=(who,type,extra={})=>room.input(who,{type,serial:room.serial,...extra},now);
  const act=(type,extra)=>send(teacher,type,extra);
  const drop=(i,ball,wrong=false)=>{
    const p=controls[i],team=p.player.team;
    Object.assign(room.claws[team],{x:EXIT.x*((team==='red')!==wrong?-1:1),z:EXIT.z,ball:ball.id,state:'held'});
    Object.assign(ball,{state:'held',team});
    send(p,'drop');
  };
  return {room,teacher,controls,step,send,act,drop};
}

test('Frenzy shows 2s surprise intro then locks for 3s countdown, keeps counting, and doubles only match points',()=>{
  const {room,teacher,act,controls,drop,step}=prepare({frenzy:true,double:true,buzz:true});
  act('start');
  assert.equal(room.view(teacher).question,null);
  assert.equal(room.view(teacher).cheerOpen,false);
  assert.equal(room.balls.length,22);
  assert.ok(room.balls.every(b=>!b.label));
  step(2000);
  assert.equal(room.view(teacher).cheerOpen,true);
  step(2999);
  assert.equal(room.view(controls[0]).canAct,false);
  step(1);
  assert.ok(room.view(controls[0]).canMove);
  drop(0,room.balls[0]);step(850);
  drop(0,room.balls[8]);step(850);
  drop(1,room.balls[5],true);step(850);
  assert.deepEqual(room.tally,{red:2,blue:0});
  assert.equal(room.phase,'play');
  assert.equal(room.score.red,0);
  step(7400);drop(1,room.balls[3]);step(60);
  assert.equal(room.phase,'settling');
  step(900);
  assert.deepEqual(room.tally,{red:2,blue:1});
  assert.equal(room.score.red,2);
  act('next');act('start');
  assert.equal(room.view(teacher).frenzy,false);
  assert.equal(room.view(teacher).points,1);
  assert.equal(room.tally.red,0);
});

test('Frenzy tie after deadline, no point for an unreleased ball',()=>{
  const {room,act,drop,step}=prepare({frenzy:true});
  act('start');step(14980);
  drop(0,room.balls[0]);drop(1,room.balls[1]);step(900);
  assert.deepEqual(room.tally,{red:1,blue:1});
  assert.deepEqual(room.score,{red:0,blue:0});
  assert.equal(room.phase,'result');
});

test('edited deck locks on start and applies read time, difficulty, blanks and score',()=>{
  const {room,act,step,drop}=prepare();
  act('edit',{op:'order',index:1,to:0});
  assert.equal(room.deck[0].zh,'題目 1');
  act('edit',{op:'rules',index:0,rules:{blanks:18,copies:1,threshold:0.7,read:4,double:true}});
  act('start');
  act('edit',{op:'rules',index:0,rules:{frenzy:true}});
  assert.ok(!room.deck[0].frenzy);
  assert.equal(room.claws.blue.threshold,.7);
  assert.equal(room.balls.filter(b=>!b.label).length,18);
  assert.equal(room.balls.filter(b=>b.label).length,4);
  step(4000);assert.equal(room.phase,'play');
  drop(1,room.balls[0]);step(990);
  assert.equal(room.score.blue,2);
});

test('after takeover old host cannot advance, and public roles have no private deck',()=>{
  const {room,teacher,act,send,controls}=prepare();
  const oldKey=room.teacher;
  assert.equal(room.transfer('invalid',Date.now()),null);
  const next=room.identify(room.transfer(room.invites.blue,Date.now()));
  assert.equal(room.identify(oldKey),null);
  act('start');assert.equal(room.phase,'lobby');
  for(const who of [teacher,controls[0],room.identify(room.viewer)]){
    const state=room.view(who);
    for(const key of ['control','queue','deck','rules','history'])assert.ok(!(key in state));
  }
  send(next,'start');assert.equal(room.phase,'reading');
});

test('28 waiting students have stable snapshots and cannot move or extend the clock',()=>{
  const {room,act,controls,step,send}=prepare({},30);
  act('start');step(7000);
  const idle=room.expires;
  const state=controls.slice(2).map(c=>room.view(c));
  step(200);
  for(const c of controls.slice(2)){
    send(c,'move',{x:1});send(c,'grab');send(c,'keep');
  }
  assert.equal(room.expires,idle);
  assert.equal(room.claws.red.axisX,0);
  assert.equal(room.claws.blue.state,'idle');
  send(controls[0],'move',{x:1});
  step(1000);
  assert.deepEqual(controls.slice(2).map(c=>room.view(c)),state);
  assert.ok(room.expires>idle);
});

test('idle timer is independent of online status, reconnects and late joins',()=>{
  const {room,act,controls,teacher,step}=prepare();
  const until=room.expires;
  step(239999);
  assert.equal(room.view(teacher).expireSoon,false);
  step(1);
  assert.equal(room.view(teacher).expireSoon,true);
  room.markOnline(controls[1].player,false);room.markOnline(controls[1].player,true);
  room.join(room.invites.blue,'new');
  assert.equal(room.expires,until);
  step(60000);act('keep');act('start');
  assert.equal(room.expires,until);
  assert.equal(room.phase,'lobby');
  assert.equal(room.transfer(room.viewer,until),null);
});

test('teacher can extend before cutoff but not past the hard limit, finished room closes',()=>{
  const {room,step,act}=prepare();
  const original=room.expires;
  step(241000);act('keep');
  assert.equal(room.expires,original+241000);
  room.hardLimit=room.last+60000;
  act('keep');assert.equal(room.expires,room.hardLimit);
  act('end');act('close');
  assert.equal(room.expires,room.last);
});

test('Claw deck editing supports append insert, reorder, replace, delete below 10, bank clamping, and play lock',()=>{
  const {room,act}=prepare();
  assert.equal(room.deck.length,10);

  // Append to tail (index === deck.length)
  act('edit',{op:'insert',index:10,card:{zh:'尾題',en:'Tail',options:['aa','bb','cc','dd'],answer:0}});
  assert.equal(room.deck.length,11);
  assert.equal(room.deck[10].zh,'尾題');

  // Reorder & replace
  act('edit',{op:'order',index:10,to:0});
  assert.equal(room.deck[0].zh,'尾題');
  act('edit',{op:'replace',index:0,card:{zh:'已改',en:'Edited',options:['aa','bb','cc','dd'],answer:1}});
  assert.equal(room.deck[0].zh,'已改');
  assert.equal(room.deck[0].en,'Edited');

  // Delete below 10 down to 1
  for(let k=0;k<10;k++){
    act('edit',{op:'remove',index:0});
  }
  assert.equal(room.deck.length,1);
  // Cannot delete last remaining question
  act('edit',{op:'remove',index:0});
  assert.equal(room.deck.length,1);

  // Bank clamps cleanly to 60 total without silently failing
  const big=Array.from({length:65},(_,i)=>({zh:`題 ${i}`,en:`Q ${i}`,options:['aa','bb','cc','dd'],answer:0}));
  act('edit',{op:'bank',index:0,deck:big});
  assert.equal(room.deck.length,60);

  // While playing, round #0 is locked from edit/remove/order
  act('start');
  const firstZh=room.deck[0].zh;
  act('edit',{op:'remove',index:0});
  assert.equal(room.deck[0].zh,firstZh);
  act('edit',{op:'order',index:1,to:0});
  assert.equal(room.deck[0].zh,firstZh);
});

