import { useEffect, useId, useState, type FormEvent } from "react";
import { Dialog } from "../ui/Dialog";
import { createFolder, getFolderMutationError } from "../../services/folders";

export default function CreateFolderDialog({ open, parentId, onClose, onCreated }: {
  open: boolean;
  parentId: string | null;
  onClose: () => void;
  onCreated: () => void;
}) {
  const id = useId();
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setName("");
      setError("");
    }
  }, [open, parentId]);

  const handleClose = () => {
    onClose();
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalizedName = name.trim();
    if (!normalizedName) {
      setError("Nhập tên thư mục, không để trống hoặc chỉ có khoảng trắng.");
      return;
    }
    if (normalizedName.length > 255) {
      setError("Tên thư mục không được vượt quá 255 ký tự.");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      await createFolder(normalizedName, parentId);
      onCreated();
      onClose();
    } catch (requestError) {
      setError(getFolderMutationError(requestError));
    } finally {
      setSubmitting(false);
    }
  };

  return <Dialog
    open={open}
    title="Tạo thư mục mới"
    description={parentId ? "Thư mục sẽ được tạo bên trong vị trí hiện tại." : "Thư mục sẽ được tạo trong My Drive."}
    closeDisabled={submitting}
    onClose={handleClose}
    actions={<>
      <button type="button" className="button button-secondary" onClick={handleClose} disabled={submitting}>Hủy</button>
      <button type="submit" form={`${id}-form`} className="button button-primary" disabled={submitting}>{submitting ? "Đang tạo…" : "Tạo thư mục"}</button>
    </>}
  >
    <form id={`${id}-form`} onSubmit={handleSubmit}>
      <label className="drive-form-label" htmlFor={`${id}-name`}>Tên thư mục</label>
      <input
        id={`${id}-name`}
        className="input drive-folder-input"
        type="text"
        value={name}
        maxLength={255}
        autoFocus
        placeholder="Ví dụ: Tài liệu"
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : `${id}-hint`}
        onChange={(event) => { setName(event.target.value); setError(""); }}
      />
      {error ? <p id={`${id}-error`} className="drive-form-error" role="alert">{error}</p> : <p id={`${id}-hint`} className="drive-form-hint">Tối đa 255 ký tự.</p>}
    </form>
  </Dialog>;
}
