'use client';

import { useEffect, useRef, useState } from 'react';
import { API_BASE_URL } from '@/lib/api/client';

export function AccountEditor({ getToken, onSaved }: {
  getToken: () => Promise<string>;
  onSaved: (profile: { email: string; displayName: string }) => void;
}) {
  const tokenProvider = useRef(getToken);
  tokenProvider.current = getToken;
  const [profile, setProfile] = useState<{ email: string; displayName: string }>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch(API_BASE_URL + '/admin/auth/me', {
          headers: { Authorization: 'Bearer ' + await tokenProvider.current() },
          signal: controller.signal, cache: 'no-store',
        });
        const { data } = await response.json();
        if (!response.ok || typeof data?.email !== 'string' || typeof data?.displayName !== 'string') {
          throw new Error('Không tải được thông tin tài khoản.');
        }
        if (!controller.signal.aborted) setProfile({ email: data.email, displayName: data.displayName });
      } catch {
        if (!controller.signal.aborted) setError('Không tải được thông tin tài khoản.');
      }
    })();
    return () => controller.abort();
  }, []);

  return <section className="media-manager !m-0 !max-w-none !p-0">
    <h1 className="mb-4 text-xl font-bold">Tài khoản của tôi</h1>
    {error && <p role="alert" className="media-error">{error}</p>}
    {saved && <p role="status" className="media-success">Đã cập nhật tài khoản.</p>}
    {!profile && !error && <p role="status">Đang tải tài khoản…</p>}
    {profile && <form className="media-panel max-w-xl" onSubmit={async event => {
      event.preventDefault();
      const form = event.currentTarget;
      const fields = Object.fromEntries(new FormData(form));
      setSaved(false);
      setError('');
      if (fields.newPassword !== fields.confirmPassword) {
        setError('Mật khẩu mới và phần xác nhận chưa khớp.');
        return;
      }
      setBusy(true);
      try {
        const response = await fetch(API_BASE_URL + '/admin/auth/me', {
          method: 'PATCH', headers: { Authorization: 'Bearer ' + await getToken(), 'Content-Type': 'application/json' },
          body: JSON.stringify(fields),
        });
        if (!response.ok) {
          const payload = await response.json();
          throw new Error(payload.error?.message || 'Không cập nhật được tài khoản.');
        }
        const updated = { email: String(fields.email).trim(), displayName: String(fields.displayName).trim() };
        form.reset();
        setProfile(updated);
        onSaved(updated);
        setSaved(true);
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Không cập nhật được tài khoản.');
      } finally {
        setBusy(false);
      }
    }}>
      <fieldset disabled={busy}>
        <label>Email đăng nhập<input name="email" type="email" maxLength={120} autoComplete="username" required value={profile.email} onChange={event => setProfile({ ...profile, email: event.target.value })} /></label>
        <label>Tên hiển thị<input name="displayName" maxLength={100} required value={profile.displayName} onChange={event => setProfile({ ...profile, displayName: event.target.value })} /></label>
        <label>Mật khẩu hiện tại<input name="currentPassword" type="password" autoComplete="current-password" required /></label>
        <p className="mb-2 text-sm text-slate-600">Để trống hai ô dưới nếu chỉ đổi email hoặc tên hiển thị.</p>
        <label>Mật khẩu mới<input name="newPassword" type="password" autoComplete="new-password" minLength={12} maxLength={72} /></label>
        <label>Xác nhận mật khẩu mới<input name="confirmPassword" type="password" autoComplete="new-password" minLength={12} maxLength={72} /></label>
        <button type="submit">{busy ? 'Đang lưu…' : 'Lưu thay đổi'}</button>
      </fieldset>
    </form>}
  </section>;
}
