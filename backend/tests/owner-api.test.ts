import { beforeEach, describe, expect, it, vi } from 'vitest';
const db=vi.hoisted(()=>({query:vi.fn(),execute:vi.fn(),role:'owner',user:'owner-a',org:'org-a'}));
vi.mock('../src/config/oracle.js',()=>({queryRows:db.query,executeStatement:vi.fn(),withConnection:async(fn:(c:unknown)=>unknown)=>fn({execute:db.execute}),withTransaction:async(fn:(c:unknown)=>unknown)=>fn({execute:db.execute})}));
import { buildApp } from '../src/app.js';
import { loadEnv } from '../src/config/env.js';
beforeEach(()=>{vi.clearAllMocks();db.role='owner';db.user='owner-a';db.org='org-a';db.query.mockImplementation(async(sql:string)=>sql.includes('FROM user_sessions')?[{SESSION_ID:'s',USER_ID:db.user,EMAIL:'test@example.invalid',FULL_NAME:'Test',ORGANIZATION_ID:db.org,ROLE:db.role,CSRF_TOKEN_HASH:'unused'}]:[]);});
describe('Oracle Owner read scope',()=>{
 it('uses the authenticated tenant for both Owners without personal filters or caps',async()=>{
  const app=await buildApp(loadEnv({NODE_ENV:'test',LOG_LEVEL:'silent'}));
  for(const user of ['owner-a','owner-b']){db.user=user;for(const path of ['/api/v1/projects','/api/v1/tasks','/api/v1/users','/api/v1/attendance','/api/v1/work-logs','/api/v1/files']){
   db.query.mockClear();const response=await app.inject({method:'GET',url:path,cookies:{truvo_session:'session'}});expect(response.statusCode).toBe(200);
   const reads=db.query.mock.calls.filter(([sql])=>!sql.includes('FROM user_sessions'));
   expect(reads.length).toBeGreaterThan(0);
   for(const[sql,binds]of reads){expect(sql).toContain(':organizationId');expect(binds.organizationId).toBe('org-a');expect(sql).not.toContain('FETCH FIRST 100 ROWS ONLY');}
  }}await app.close();
 });
 it.each(['admin','project_manager','department_manager','account_manager','finance_manager','team_member','freelancer'])('retains %s attendance cap',async role=>{
  db.role=role;const app=await buildApp(loadEnv({NODE_ENV:'test',LOG_LEVEL:'silent'}));
  const response=await app.inject({method:'GET',url:'/api/v1/attendance',cookies:{truvo_session:'session'}});expect(response.statusCode).toBe(200);
  expect(db.query.mock.calls.find(([sql])=>sql.includes('FROM attendance_records'))?.[0]).toContain('FETCH FIRST 100 ROWS ONLY');await app.close();
 });
 it('never broadens a client into an internal user list',async()=>{
  db.role='client';const app=await buildApp(loadEnv({NODE_ENV:'test',LOG_LEVEL:'silent'}));
  expect((await app.inject({method:'GET',url:'/api/v1/users',cookies:{truvo_session:'session'}})).statusCode).toBe(403);await app.close();
 });
});
