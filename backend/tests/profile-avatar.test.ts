import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  viewer: 'viewer' as string | null,
  org: true,
  key: 'avatars/target/photo-a.png' as string | null,
  dbError: false,
  download: vi.fn(),
  remove: vi.fn(),
  update: vi.fn(),
  invalidate: vi.fn(),
}));
vi.mock('@/services/supabase/server', () => ({ createClient: async () => ({ auth: { getUser: async () => ({ data: { user: state.viewer ? { id: state.viewer } : null } }) } }) }));
vi.mock('next/cache', () => ({ revalidatePath: state.invalidate }));
vi.mock('@/services/supabase/admin', () => ({ createAdminClient: () => ({
  from: (table: string) => {
    let id = '';
    const query = {
      select: () => query,
      eq: (_field: string, value: string) => { id = value; return query; },
      update: (value: unknown) => { state.update(value); return query; },
      single: async () => ({ data: state.dbError ? null : { id }, error: state.dbError ? new Error('No row') : null }),
      maybeSingle: async () => ({ data: { profile_photo_key: state.key, profile_photo_mime_type: 'image/png' } }),
      then: (resolve: (value: unknown) => unknown) => Promise.resolve({ data: [{ organization_id: id === 'viewer' || state.org ? 'org-a' : 'org-b' }] }).then(resolve),
    };
    if (!['profiles', 'memberships'].includes(table)) throw Error('Unexpected table');
    return query;
  },
  storage: { from: () => ({ download: state.download, upload: async () => ({ error: null }), remove: state.remove }) },
}) }));
import { GET } from '../../src/app/api/v1/profile/avatar/[userId]/route';
import { POST, DELETE } from '../../src/app/api/v1/profile/avatar/route';
const get = (etag?: string) => GET(new Request('http://localhost/api/avatar/target', { headers: etag ? { 'If-None-Match': etag } : {} }), { params: Promise.resolve({ userId: 'target' }) });

beforeEach(() => {
  vi.clearAllMocks();
  state.viewer = 'viewer'; state.org = true; state.key = 'avatars/target/photo-a.png'; state.dbError = false;
  state.download.mockResolvedValue({ data: new Blob(['photo']), error: null });
  state.remove.mockResolvedValue({ error: null });
});
describe('Private per-user profile photos', () => {
  it('requires authentication even for conditional requests', async () => {
    state.viewer = null;
    expect((await get('"cached"')).status).toBe(401);
    expect(state.download).not.toHaveBeenCalled();
  });
  it('denies users outside a shared organization', async () => {
    state.org = false;
    expect((await get()).status).toBe(403);
    expect(state.download).not.toHaveBeenCalled();
  });
  it('loads the target photo and revalidates cached bytes without disabling caching', async () => {
    const response = await get();
    expect(response.status).toBe(200);
    expect(state.download).toHaveBeenCalledWith('avatars/target/photo-a.png');
    expect(response.headers.get('Cache-Control')).toContain('no-cache');
    expect(response.headers.get('Cache-Control')).not.toContain('no-store');
    expect((await get(response.headers.get('ETag')!)).status).toBe(304);
  });
  it('never validates an old photo after replacement or deletion', async () => {
    const etag = (await get()).headers.get('ETag')!;
    state.key = 'avatars/target/photo-b.png';
    expect((await get(etag)).status).toBe(200);
    state.key = null;
    expect((await get(etag)).status).toBe(404);
  });
  it('rechecks organization access before returning 304', async () => {
    const etag = (await get()).headers.get('ETag')!;
    state.org = false;
    expect((await get(etag)).status).toBe(403);
  });
  it('rolls back the upload if the profile row cannot be updated', async () => {
    state.dbError = true;
    const fd = new FormData();
    fd.append('file', new File([new Uint8Array([137,80,78,71,13,10,26,10,0,0,0,0])], 'photo.png', { type: 'image/png' }));
    const response = await POST(new Request('http://localhost/api/avatar', { method: 'POST', body: fd }));
    expect(response.status).toBe(500);
    expect(state.remove).toHaveBeenCalledOnce();
    expect(state.remove.mock.calls[0][0][0]).toMatch(/^avatars\/viewer\//);
    expect(state.invalidate).not.toHaveBeenCalled();
  });
  it('persists a versioned photo reference for the authenticated user', async () => {
    const fd = new FormData();
    fd.append('file', new File([new Uint8Array([137,80,78,71,13,10,26,10,0,0,0,0])], 'photo.png', { type: 'image/png' }));
    const response = await POST(new Request('http://localhost/api/avatar', { method: 'POST', body: fd }));
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.avatarUrl).toMatch(/^\/api\/v1\/profile\/avatar\/viewer\?v=\d+$/);
    expect(state.update.mock.calls[0][0].avatar_url).toBe(body.avatarUrl);
    expect(state.update.mock.calls[0][0].profile_photo_key).toMatch(/^avatars\/viewer\//);
    expect(state.invalidate).toHaveBeenCalledWith('/', 'layout');
  });
  it('invalidates persistent layouts after deletion', async () => {
    expect((await DELETE()).status).toBe(200);
    expect(state.invalidate).toHaveBeenCalledWith('/', 'layout');
  });
});
