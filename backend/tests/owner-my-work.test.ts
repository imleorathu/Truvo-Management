import { beforeEach,describe,expect,it,vi } from 'vitest';
import type { WorkspaceContext } from '../../src/types';
const state=vi.hoisted(()=>({completions:[{checklist_item_id:'item',assigned_user_id:'member-a',is_completed:true}],calls:[] as {table:string;filters:[string,unknown][]}[]}));
vi.mock('@/services/supabase/server',()=>({createClient:async()=>({from:(table:string)=>{
 const filters:[string,unknown][]=[];state.calls.push({table,filters});let offset=0;
 const q={select:()=>q,eq:(column:string,value:unknown)=>{filters.push([column,value]);return q;},in:()=>q,order:()=>q,limit:()=>q,range:(from:number)=>{offset=from;return q;},then:(resolve:(r:unknown)=>unknown)=>{
 const rows=table==='task_assignments'&&!filters.some(([column])=>column==='assigned_user_id')?[{task_id:'task',assigned_user_id:'member-b'}]:[];
 return Promise.resolve({data:offset?[]:rows,error:null}).then(resolve);
 }};return q;
}})}));
vi.mock('@/modules/tasks/services/task.service',()=>({getTasksPageData:async()=>({tasks:[{id:'task',project_id:'project',title:'Other member task',assignee_id:'member-a',status:'todo',priority:'medium',created_at:'2026-12-02'},{id:'unassigned',project_id:'project',title:'Unassigned',assignee_id:null,status:'todo',created_at:'2026-12-02'}],projects:[{id:'project',title:'Project'}],members:[{id:'member-a',name:'Member A'},{id:'member-b',name:'Member B'}],checklists:[{id:'item',task_id:'task',title:'Work',completed:false}],checklistCompletions:state.completions,checklistComments:[]})}));
import {getMyWorkTasks} from '../../src/modules/my-work/services/my-work.service';
const ctx={role:'owner',roles:['owner'],user:{id:'owner-b'},organizationId:'org-a'} as WorkspaceContext;
beforeEach(()=>{state.calls=[];state.completions=[{checklist_item_id:'item',assigned_user_id:'member-a',is_completed:true}];});
describe('Owner My Work visibility',()=>{
 it('shows all org tasks including other assignees and unassigned tasks',async()=>{
  const tasks=await getMyWorkTasks(ctx);
  expect(tasks.map(t=>t.id)).toEqual(['task','unassigned']);
  expect(tasks[0].assignees?.map(a=>a.id)).toEqual(['member-a','member-b']);
  expect(tasks[0].checklist[0].isCompleted).toBe(false);
 });
 it('requires every assigned user completion before reporting complete',async()=>{
  state.completions.push({checklist_item_id:'item',assigned_user_id:'member-b',is_completed:true});
  expect((await getMyWorkTasks(ctx))[0].checklist[0].isCompleted).toBe(true);
 });
 it('keeps the personal Owner view scoped to the signed-in user',async()=>{
  expect(await getMyWorkTasks(ctx,true)).toEqual([]);
  expect(state.calls.find(c=>c.table==='tasks')?.filters).toContainEqual(['assignee_id','owner-b']);
  expect(state.calls.find(c=>c.table==='task_assignments')?.filters).toContainEqual(['assigned_user_id','owner-b']);
 });
 it('does not broaden nonowner assignment reads',async()=>{
  await getMyWorkTasks({...ctx,role:'member',roles:['member']});
  expect(state.calls.find(c=>c.table==='tasks')?.filters).toContainEqual(['assignee_id','owner-b']);
 });
});
