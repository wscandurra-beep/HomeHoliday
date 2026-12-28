import test from 'node:test';
import assert from 'node:assert/strict';
import { cloudError, hasAuthenticatedSession, preferredWorkspace, fetchExistingWorkspaces } from '../src/cloudAccess.mjs';
test('validates JWT-backed authenticated session, not merely a user object',()=>{
  assert.equal(hasAuthenticatedSession({user:{id:'u'},session:{token:'opaque'}}),false);
  assert.equal(hasAuthenticatedSession({user:{id:'u'}}),false);
  assert.equal(hasAuthenticatedSession({user:{id:'u'},session:{token:'a.b.c'}}),true);
});
test('preserves selected group and prefers a non-personal group on new browsers',()=>{
  const groups=[{id:'p',name:'La mia ricerca'},{id:'s',name:'Casa Bardonecchia'}];
  assert.equal(preferredWorkspace(groups,'p'),'p');
  assert.equal(preferredWorkspace(groups,null),'s');
  assert.equal(preferredWorkspace([],null),'');
});
test('loads existing groups without calling the workspace creation RPC',async()=>{
  const groups=[{id:'p',name:'La mia ricerca'},{id:'s',name:'Casa Bardonecchia'}];
  const client={from(table){assert.equal(table,'workspaces');return {select(){return {order:async()=>({data:groups,error:null})}}}},rpc(){throw new Error('RPC must not be called')}};
  assert.deepEqual(await fetchExistingWorkspaces(client),groups);
});
test('does not confuse a failed query with an empty workspace list',async()=>{
  const error={code:'AUTH_REQUIRED'};
  const client={from(){return {select(){return {order:async()=>({data:null,error})}}}}};
  await assert.rejects(fetchExistingWorkspaces(client),e=>e===error);
  assert.match(cloudError(error),/Sessione/);
  assert.match(cloudError({status:429}),/Troppe/);
  assert.match(cloudError(new TypeError('Failed to fetch')),/Connessione/);
  assert.doesNotMatch(cloudError({message:'secret user@example.com'}),/secret|@/);
});
