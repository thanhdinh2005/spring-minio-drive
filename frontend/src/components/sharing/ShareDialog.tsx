import { useEffect, useState } from "react";
import { Check, Copy, LoaderCircle, Link2, UserPlus, X } from "lucide-react";
import { Dialog } from "../ui/Dialog";
import { createOrGetPublicLink, getDirectPermissions, getFolderOwnerId, getSharingDetails, getSharingError, grantFolderPermission, parseShareRecipient, revokePermission, revokePublicLink, updatePermission, type DirectPermission, type PermissionType, type PublicLink, type SharingDetails } from "../../services/sharing";

export default function ShareDialog({ open, folderId, folderName, accountId, knownLink, onClose, onPublicLinkChange }: {
  open: boolean; folderId: string | null; folderName: string; accountId?: string;
  knownLink?: PublicLink | null; onClose: () => void; onPublicLinkChange: (folderId: string, link: PublicLink | null) => void;
}) {
  const [loading, setLoading] = useState(false);
  const [owner, setOwner] = useState(false);
  const [direct, setDirect] = useState<DirectPermission[]>([]);
  const [details, setDetails] = useState<SharingDetails | null>(null);
  const [recipient, setRecipient] = useState("");
  const [permission, setPermission] = useState<PermissionType>("VIEW");
  const [busy, setBusy] = useState(false);
  const [updatingId, setUpdatingId] = useState("");
  const [revokeId, setRevokeId] = useState("");
  const [revokeLinkConfirm, setRevokeLinkConfirm] = useState(false);
  const [link, setLink] = useState<PublicLink | null | undefined>(knownLink);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [copied, setCopied] = useState(false);

  const reload = async (id: string) => {
    const [permissions, sharingDetails] = await Promise.all([getDirectPermissions(id), getSharingDetails(id)]);
    setDirect(permissions); setDetails(sharingDetails);
  };
  useEffect(() => {
    if (!open || !folderId) return;
    let active = true;
    setLoading(true); setOwner(false); setDirect([]); setDetails(null); setRecipient(""); setError(""); setNotice(""); setCopied(false); setRevokeLinkConfirm(false); setLink(knownLink);
    (async () => {
      try {
        const ownerId = await getFolderOwnerId(folderId);
        if (!active) return;
        const isOwner = Boolean(accountId && ownerId === accountId);
        setOwner(isOwner);
        if (isOwner) await reload(folderId);
      } catch (cause) { if (active) setError(getSharingError(cause)); }
      finally { if (active) setLoading(false); }
    })();
    return () => { active = false; };
  }, [open, folderId, accountId]);

  const refresh = async () => { if (folderId) await reload(folderId); };
  const handleShare = async () => {
    if (!folderId || busy) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const model = parseShareRecipient(recipient);
      await grantFolderPermission(folderId, model, permission);
      setRecipient(""); await refresh(); setNotice("Đã cấp quyền chia sẻ.");
    } catch (cause) { setError(getSharingError(cause)); }
    finally { setBusy(false); }
  };
  const handlePermissionChange = async (grant: DirectPermission, next: PermissionType) => {
    setUpdatingId(grant.id); setError(""); setNotice("");
    try { await updatePermission(grant.id, next); await refresh(); setNotice("Đã cập nhật quyền."); }
    catch (cause) { setError(getSharingError(cause)); }
    finally { setUpdatingId(""); }
  };
  const handleRevoke = async () => {
    if (!revokeId) return;
    setUpdatingId(revokeId); setError("");
    try { await revokePermission(revokeId); setRevokeId(""); await refresh(); setNotice("Đã thu hồi quyền truy cập."); }
    catch (cause) { setError(getSharingError(cause)); }
    finally { setUpdatingId(""); }
  };
  const handleCreateLink = async () => {
    if (!folderId || busy) return;
    setBusy(true); setError(""); setNotice("");
    try { const result = await createOrGetPublicLink(folderId); setLink(result); onPublicLinkChange(folderId, result); setNotice("Public link đã sẵn sàng."); }
    catch (cause) { setError(getSharingError(cause)); }
    finally { setBusy(false); }
  };
  const handleRevokeLink = async () => {
    if (!folderId || busy || !link) return;
    setBusy(true); setError("");
    try { await revokePublicLink(folderId); setLink(null); onPublicLinkChange(folderId, null); setNotice("Đã thu hồi public link."); }
    catch (cause) { setError(getSharingError(cause)); }
    finally { setBusy(false); }
  };
  const browserLink = link ? `${window.location.origin}/public/${encodeURIComponent(link.publicToken)}` : "";
  const copyLink = async () => {
    try { await navigator.clipboard.writeText(browserLink); setCopied(true); setNotice("Đã sao chép liên kết public browser."); }
    catch { setError("Không thể sao chép vào clipboard. Hãy chọn và sao chép liên kết hiển thị."); }
  };

  const inherited = (details?.users ?? []).flatMap((user) => {
    const sources = (user.sources ?? []).filter((source) => source.inherited && source.folderId && source.folderName && source.permissionId && source.grantedById);
    return sources.length ? [{ user, sources }] : [];
  });

  return <Dialog className="share-dialog" open={open} title="Chia sẻ folder" description={folderName} onClose={onClose} closeDisabled={busy}>
    {loading ? <div className="share-loading" role="status"><LoaderCircle className="spin" size={22} /> Đang tải quyền…</div>
      : !owner ? <div className="share-state share-error" role="alert">{accountId ? "Chỉ owner trực tiếp của folder mới được quản lý chia sẻ." : "Không xác định được tài khoản hiện tại; thao tác chia sẻ đang bị khóa."}{error && <p>{error}</p>}</div>
        : <div className="share-content">
          <section className="share-section"><h3>Chia sẻ với người khác</h3><div className="share-form"><label className="share-recipient"><span className="sr-only">UUID hoặc email người nhận</span><input className="input" value={recipient} onChange={(event) => setRecipient(event.target.value)} placeholder="UUID tài khoản hoặc email" onKeyDown={(event) => { if (event.key === "Enter") void handleShare(); }} /></label><label><span className="sr-only">Quyền truy cập</span><select className="select" value={permission} onChange={(event) => setPermission(event.target.value as PermissionType)}><option value="VIEW">Viewer</option><option value="EDIT">Editor</option></select></label><button className="button button-primary" type="button" disabled={busy || !recipient.trim()} onClick={() => void handleShare()}><UserPlus size={16} /> Chia sẻ</button></div><p className="share-helper">Backend hiện nhận UUID. Email được nhận diện riêng nhưng chưa thể gửi cho tới khi Backend hỗ trợ tra cứu/chia sẻ bằng email.</p></section>

          <section className="share-section"><h3>Người có quyền truy cập</h3>{direct.length === 0 ? <p className="share-muted">Chưa có quyền trực tiếp trên folder này.</p> : <ul className="share-permission-list">{direct.map((grant) => <li key={grant.id}><div className="share-user"><span className="share-avatar">{grant.sharedWithUser.email.slice(0, 1).toUpperCase()}</span><span><strong>{grant.sharedWithUser.email}</strong><small>Chia sẻ trực tiếp</small></span></div><select className="select share-permission-select" aria-label={`Quyền của ${grant.sharedWithUser.email}`} value={grant.permissionType} disabled={busy || updatingId === grant.id} onChange={(event) => void handlePermissionChange(grant, event.target.value as PermissionType)}><option value="VIEW">Viewer</option><option value="EDIT">Editor</option></select><button type="button" className="icon-button share-revoke" aria-label={`Thu hồi quyền của ${grant.sharedWithUser.email}`} title="Thu hồi quyền" disabled={busy || Boolean(updatingId)} onClick={() => setRevokeId(grant.id)}><X size={16} /></button></li>)}</ul>}</section>

          {inherited.length > 0 && <section className="share-section"><h3>Quyền kế thừa</h3><p className="share-muted">Quyền này đến từ folder cha và chỉ hiển thị; hãy quản lý tại folder cấp quyền.</p><ul className="share-inherited-list">{inherited.map(({ user, sources }) => <li key={user.userId}><strong>{user.userEmail || user.userName}</strong><span className="share-effective">Quyền hiệu lực: {user.effectivePermission}</span><ul>{sources.map((source) => <li key={`${user.userId}-${source.permissionId}`}>{source.permission} từ “{source.folderName}”</li>)}</ul></li>)}</ul></section>}

          <section className="share-section share-general"><h3><Link2 size={17} /> Quyền truy cập chung</h3>{link === undefined ? <p className="share-muted">Trạng thái hiện chưa được API đọc. Dùng nút bên dưới để Backend tạo hoặc trả lại public link hiện có.</p> : link === null ? <p className="share-muted">Restricted — chỉ người được chia sẻ trực tiếp mới có quyền.</p> : <div className="share-public-link"><label htmlFor="share-public-url">Public browser link</label><div><input id="share-public-url" className="input" readOnly value={browserLink} /><button type="button" className="button button-outline" onClick={() => void copyLink()}><Copy size={15} />{copied ? "Đã sao chép" : "Sao chép"}</button></div><small>Token public riêng biệt với presigned URL tải file.</small></div>}
            <div className="share-link-actions">{link ? <button type="button" className="button button-outline" disabled={busy} onClick={() => setRevokeLinkConfirm(true)}>Thu hồi public link</button> : link === null ? null : <button type="button" className="button button-primary" disabled={busy} onClick={() => void handleCreateLink()}>{busy ? "Đang xử lý…" : "Tạo hoặc lấy public link"}</button>}</div>
            {link && <div className="share-api-link"><span>Backend URL: </span><a href={link.publicUrl} target="_blank" rel="noreferrer">{link.publicUrl}</a></div>}
          </section>
          {revokeId && <div className="share-confirm" role="alertdialog" aria-label="Xác nhận thu hồi quyền"><p>Thu hồi quyền của {direct.find((item) => item.id === revokeId)?.sharedWithUser.email}?</p><button type="button" className="button button-secondary" onClick={() => setRevokeId("")}>Hủy</button><button type="button" className="button button-danger" disabled={Boolean(updatingId)} onClick={() => void handleRevoke()}>Thu hồi</button></div>}
          {revokeLinkConfirm && <div className="share-confirm" role="alertdialog" aria-label="Xác nhận thu hồi public link"><p>Thu hồi sẽ khiến public token hiện tại không thể truy cập folder.</p><button type="button" className="button button-secondary" onClick={() => setRevokeLinkConfirm(false)}>Hủy</button><button type="button" className="button button-danger" disabled={busy} onClick={() => { setRevokeLinkConfirm(false); void handleRevokeLink(); }}>Thu hồi link</button></div>}
          {notice && <p className="share-notice" role="status"><Check size={15} />{notice}</p>}
          {error && <p className="share-error" role="alert">{error}</p>}
        </div>}
  </Dialog>;
}
