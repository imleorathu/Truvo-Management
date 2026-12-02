import { describe, expect, it, vi } from 'vitest';
const auth=vi.hoisted(()=>({list:vi.fn()}));
vi.mock('@/services/supabase/admin',()=>({createAdminClient:()=>({auth:{admin:{listUsers:auth.list}}})}));
import {resolveMemberDirectory} from '../../src/services/supabase/member-emails.server';
describe('Owner organization user directory',()=>{
 it('finds a later Auth page and returns only authorized membership IDs',async()=>{
  auth.list.mockImplementation(async({page}:{page:number})=>({data:{users:page===1?Array.from({length:500},(_,i)=>({id:'outside-'+i,email:'private@example.test'})):[{id:'authorized',email:'member@example.test',banned_until:'2999-01-01T00:00:00Z'},{id:'outside-last',email:'private-last@example.test'}]},error:null}));
  const directory=await resolveMemberDirectory(['authorized']);
  expect(auth.list).toHaveBeenCalledTimes(2);
  expect([...directory.keys()]).toEqual(['authorized']);
  expect(directory.get('authorized')).toEqual({email:'member@example.test',status:'inactive'});
 });
 it('does not invent email addresses after an Auth failure',async()=>{
  auth.list.mockResolvedValue({error:{message:'Unavailable'}});
  await expect(resolveMemberDirectory(['authorized'])).rejects.toThrow('Unable to load');
 });
});
