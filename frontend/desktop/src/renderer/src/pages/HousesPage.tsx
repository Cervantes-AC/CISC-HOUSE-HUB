import { houseBrand } from "../components/branding";
import { useEffect, useState, type FormEvent } from "react";
import type { DesktopHouse, DesktopHouseInput } from "../../../shared/api";

interface HousesPageProps {
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
}

interface HouseFormState {
  name: string;
  color_hex: string;
  motto: string;
  description: string;
}

const emptyForm: HouseFormState = {
  name: "",
  color_hex: "#293D68",
  motto: "",
  description: "",
};

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

export function HousesPage({
  canCreate,
  canUpdate,
  canDelete,
}: HousesPageProps) {
  const [houses, setHouses] = useState<DesktopHouse[]>([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formMode, setFormMode] = useState<"create" | DesktopHouse | null>(null);
  const [form, setForm] = useState<HouseFormState>(emptyForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteCandidate, setDeleteCandidate] = useState<DesktopHouse | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    setLoading(true);
    setError(null);
    void window.desktop.listHouses(page).then((result) => {
      if (!current) return;
      setHouses(result.data);
      setLastPage(result.meta.last_page);
      setLoading(false);
    }).catch((requestError: unknown) => {
      if (!current) return;
      setError(getErrorMessage(requestError, "The house list could not be loaded."));
      setLoading(false);
    });

    return () => {
      current = false;
    };
  }, [page, reloadKey]);

  function startCreate() {
    setFormMode("create");
    setForm(emptyForm);
    setFormError(null);
  }

  function startEdit(house: DesktopHouse) {
    setFormMode(house);
    setForm({
      name: house.name,
      color_hex: house.color_hex,
      motto: house.motto ?? "",
      description: house.description ?? "",
    });
    setFormError(null);
  }

  async function submitForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input: DesktopHouseInput = {
      name: form.name.trim(),
      color_hex: form.color_hex.toUpperCase(),
      motto: form.motto.trim() || null,
      description: form.description.trim() || null,
    };
    setSaving(true);
    setFormError(null);
    try {
      if (formMode === "create") {
        await window.desktop.createHouse(input);
        setNotice("House created.");
        setPage(1);
      } else if (formMode) {
        await window.desktop.updateHouse(formMode.id, input);
        setNotice("House updated.");
      }
      setFormMode(null);
      setReloadKey((key) => key + 1);
    } catch (requestError) {
      setFormError(getErrorMessage(requestError, "The house could not be saved."));
    } finally {
      setSaving(false);
    }
  }

  async function deleteHouse(house: DesktopHouse) {
    setDeleting(true);
    setDeleteCandidate(null);
    setError(null);
    try {
      await window.desktop.deleteHouse(house.id);
      setNotice(`${house.name} was deleted.`);
      setReloadKey((key) => key + 1);
    } catch (requestError) {
      setError(getErrorMessage(requestError, "The house could not be deleted."));
    } finally {
      setDeleting(false);
    }
  }

  function updateField<K extends keyof HouseFormState>(
    key: K,
    value: HouseFormState[K],
  ) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  return (
    <section className="module-page" aria-labelledby="houses-title">
      <header className="module-heading">
        <div>
          <p className="eyebrow">ORGANIZATION</p>
          <h1 id="houses-title">House management</h1>
          <p className="module-description">
            Maintain house identity and descriptions. Houses with assignment history cannot be deleted.
          </p>
        </div>
        {canCreate && <button className="primary-button" type="button" onClick={startCreate}>Add house</button>}
      </header>

      {notice && (
        <div className="module-notice" role="status">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss notice">×</button>
        </div>
      )}

      {formMode && (
        <form className="student-form" onSubmit={(event) => void submitForm(event)}>
          <div className="student-form-heading">
            <h2>{formMode === "create" ? "Add house" : "Edit house"}</h2>
            <button type="button" className="quiet-button" disabled={saving} onClick={() => setFormMode(null)}>Cancel</button>
          </div>
          <div className="student-form-grid">
            <label>
              House name
              <input required maxLength={30} disabled={saving} value={form.name} onChange={(event) => updateField("name", event.target.value)} />
            </label>
            <label>
              House color
              <input required type="color" disabled={saving} value={form.color_hex} onChange={(event) => updateField("color_hex", event.target.value)} />
            </label>
            <label>
              Motto
              <input maxLength={200} disabled={saving} value={form.motto} onChange={(event) => updateField("motto", event.target.value)} />
            </label>
            <label className="house-description-field">
              Description
              <textarea maxLength={2000} disabled={saving} rows={3} value={form.description} onChange={(event) => updateField("description", event.target.value)} />
            </label>
          </div>
          {formError && <p className="module-error" role="alert">{formError}</p>}
          <div className="student-form-actions">
            <button className="primary-button" type="submit" disabled={saving || (formMode !== "create" && !canUpdate)}>
              {saving ? "Saving…" : formMode === "create" ? "Create house" : "Save changes"}
            </button>
          </div>
        </form>
      )}

      {deleteCandidate && (
        <div className="module-confirm" role="alertdialog" aria-labelledby="delete-house-title" aria-describedby="delete-house-description">
          <h2 id="delete-house-title">Delete {deleteCandidate.name}?</h2>
          <p id="delete-house-description">
            This permanently removes the house if it has no assignment history. Houses with history are protected by the server.
          </p>
          <div>
            <button className="danger-button" type="button" disabled={deleting} onClick={() => void deleteHouse(deleteCandidate)}>Confirm delete</button>
            <button className="quiet-button" type="button" disabled={deleting} onClick={() => setDeleteCandidate(null)}>Cancel</button>
          </div>
        </div>
      )}

      {error && <p className="module-error" role="alert">{error}</p>}
      {loading ? (
        <p className="module-state" role="status">Loading houses…</p>
      ) : error ? null : houses.length === 0 ? (
        <p className="module-state">No houses have been configured.</p>
      ) : (
        <>
          <div className="house-grid">
            {houses.map((house) => (
              <article className="house-card" key={house.id}>
                <div
                  className="house-card-cloth"
                  style={{ backgroundColor: houseBrand(house.name)?.color ?? house.color_hex }}
                >
                  {houseBrand(house.name) && (
                    <img
                      className="house-crest"
                      src={houseBrand(house.name)!.crest}
                      alt={houseBrand(house.name)!.crestAlt}
                    />
                  )}
                  <h2>{house.name}</h2>
                  <span className="house-hex">{house.color_hex}</span>
                </div>
                {house.motto && <p className="house-motto">{house.motto}</p>}
                <p className="house-description">{house.description || "No description provided."}</p>
                {(canUpdate || canDelete) && (
                  <div className="house-card-actions">
                    {canUpdate && <button className="quiet-button" type="button" onClick={() => startEdit(house)}>Edit</button>}
                    {canDelete && <button className="danger-button" type="button" disabled={deleting} onClick={() => setDeleteCandidate(house)}>Delete</button>}
                  </div>
                )}
              </article>
            ))}
          </div>
          <div className="student-pagination">
            <span>Page {page} of {lastPage}</span>
            <div>
              <button className="quiet-button" type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</button>
              <button className="quiet-button" type="button" disabled={page >= lastPage} onClick={() => setPage((value) => value + 1)}>Next</button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
