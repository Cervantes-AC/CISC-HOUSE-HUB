import { HouseStandards } from "../components/HouseStandards";
import { HouseBadge } from "../components/HouseBadge";
import { useEffect, useState, type FormEvent } from "react";
import type {
  DesktopEvent,
  DesktopHouse,
  DesktopPointAward,
  DesktopPointRule,
  DesktopRanking,
} from "../../../shared/api";
import { allPages } from "../../../shared/allPages";

interface PointsPageProps {
  canManage: boolean;
}

type PointsTab = "rankings" | "rules" | "ledger";

function message(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

export function PointsPage({ canManage }: PointsPageProps) {
  const [tab, setTab] = useState<PointsTab>("rankings");
  const [rankings, setRankings] = useState<DesktopRanking[]>([]);
  const [rules, setRules] = useState<DesktopPointRule[]>([]);
  const [houses, setHouses] = useState<DesktopHouse[]>([]);
  const [events, setEvents] = useState<DesktopEvent[]>([]);
  const [awards, setAwards] = useState<DesktopPointAward[]>([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [ruleEdit, setRuleEdit] = useState<DesktopPointRule | "create" | null>(null);
  const [ruleName, setRuleName] = useState("");
  const [ruleDescription, setRuleDescription] = useState("");
  const [rulePoints, setRulePoints] = useState("");
  const [ruleActive, setRuleActive] = useState(true);
  const [houseId, setHouseId] = useState("");
  const [eventId, setEventId] = useState("");
  const [ruleId, setRuleId] = useState("");
  const [awardPoints, setAwardPoints] = useState("");
  const [remarks, setRemarks] = useState("");
  const [voiding, setVoiding] = useState<DesktopPointAward | null>(null);
  const [voidReason, setVoidReason] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    void Promise.all([
      window.desktop.listRankings(),
      window.desktop.listPointRules(),
      window.desktop.listHouses(1),
      allPages((page) => window.desktop.listEvents({ page })),
    ]).then(([rankingResult, ruleResult, houseResult, eventRows]) => {
      if (!active) return;
      setRankings(rankingResult);
      setRules(ruleResult);
      setHouses(houseResult.data);
      setEvents(eventRows);
      setLoading(false);
    }).catch((requestError: unknown) => {
      if (!active) return;
      setError(message(requestError, "Point data could not be loaded."));
      setLoading(false);
    });
    return () => { active = false; };
  }, [reloadKey]);

  useEffect(() => {
    if (tab !== "ledger") return;
    let active = true;
    setLoading(true);
    setError(null);
    void window.desktop.listPointAwards(page).then((result) => {
      if (!active) return;
      setAwards(result.data);
      setLastPage(result.meta.last_page);
      setLoading(false);
    }).catch((requestError: unknown) => {
      if (!active) return;
      setError(message(requestError, "The point ledger could not be loaded."));
      setLoading(false);
    });
    return () => { active = false; };
  }, [tab, page, reloadKey]);

  function startRule(rule?: DesktopPointRule) {
    setRuleEdit(rule ?? "create");
    setRuleName(rule?.name ?? "");
    setRuleDescription(rule?.description ?? "");
    setRulePoints(rule ? String(rule.points) : "");
    setRuleActive(rule?.is_active ?? true);
  }

  async function saveRule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const points = Number(rulePoints);
    if (!Number.isInteger(points) || points === 0) {
      setError("Rule points must be a non-zero whole number.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const input = {
        name: ruleName.trim(),
        description: ruleDescription.trim() || null,
        points,
        is_active: ruleActive,
      };
      if (ruleEdit === "create") await window.desktop.createPointRule(input);
      else if (ruleEdit) await window.desktop.updatePointRule(ruleEdit.id, input);
      setRuleEdit(null);
      setNotice("Point rule saved.");
      setReloadKey((value) => value + 1);
    } catch (requestError) {
      setError(message(requestError, "The point rule could not be saved."));
    } finally {
      setSaving(false);
    }
  }

  async function createAward(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const points = Number(awardPoints);
    if (!houseId || (!eventId && !ruleId) || !Number.isInteger(points) || points === 0 || !remarks.trim()) {
      setError("Choose a house and source, then enter non-zero points and remarks.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await window.desktop.createPointAward({
        house_id: Number(houseId),
        event_id: eventId ? Number(eventId) : null,
        rule_id: ruleId ? Number(ruleId) : null,
        points,
        remarks: remarks.trim(),
      });
      setNotice("Points awarded and recorded in the ledger.");
      setRemarks("");
      setAwardPoints("");
      setReloadKey((value) => value + 1);
    } catch (requestError) {
      setError(message(requestError, "The point award could not be created."));
    } finally {
      setSaving(false);
    }
  }

  async function voidAward() {
    if (!voiding || !voidReason.trim()) return;
    setSaving(true);
    setError(null);
    try {
      await window.desktop.voidPointAward(voiding.id, voidReason.trim());
      setVoiding(null);
      setVoidReason("");
      setNotice("Award voided; the original ledger record was retained.");
      setReloadKey((value) => value + 1);
    } catch (requestError) {
      setError(message(requestError, "The point award could not be voided."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="module-page" aria-labelledby="points-title">
      <header className="module-heading">
        <div><p className="eyebrow">HOUSE STANDINGS</p><h1 id="points-title">Points and rankings</h1><p className="module-description">Rankings derive from the non-voided point ledger.</p></div>
      </header>
      {notice && <div className="module-notice" role="status"><span>{notice}</span><button type="button" aria-label="Dismiss notice" onClick={() => setNotice(null)}>×</button></div>}
      {error && <p className="module-error" role="alert">{error}</p>}
      <nav className="module-tabs" aria-label="Points sections">
        {(["rankings", "rules", "ledger"] as const).map((value) => <button key={value} type="button" className={tab === value ? "is-active" : ""} aria-current={tab === value ? "page" : undefined} onClick={() => setTab(value)}>{value === "ledger" ? "Award ledger" : value === "rules" ? "Point rules" : "Rankings"}</button>)}
      </nav>

      {tab === "rankings" && (loading ? <p className="module-state" role="status">Loading rankings…</p> : error && rankings.length === 0 ? null : rankings.length === 0 ? <p className="module-state">No house rankings are available.</p> : (
        <><HouseStandards rows={rankings} /><div className="ranking-grid">{rankings.map((item) => <article className="ranking-card" key={item.house_id}><span>Rank {item.rank}</span><h2>{item.name}</h2><strong>{item.total_points.toLocaleString()} points</strong></article>)}</div></>
      ))}

      {tab === "rules" && (
        <>
          {canManage && <div className="module-heading module-subheading"><h2>Point rules</h2><button className="primary-button" type="button" onClick={() => startRule()}>Add rule</button></div>}
          {ruleEdit && <form className="student-form" onSubmit={(event) => void saveRule(event)}><div className="student-form-heading"><h2>{ruleEdit === "create" ? "Create point rule" : "Edit point rule"}</h2><button className="quiet-button" type="button" onClick={() => setRuleEdit(null)}>Cancel</button></div><div className="student-form-grid"><label>Rule name<input required maxLength={120} value={ruleName} onChange={(event) => setRuleName(event.target.value)} /></label><label>Points (positive or negative)<input required type="number" step={1} value={rulePoints} onChange={(event) => setRulePoints(event.target.value)} /></label><label className="point-description-field">Description<textarea maxLength={2000} rows={3} value={ruleDescription} onChange={(event) => setRuleDescription(event.target.value)} /></label></div><label className="student-active-toggle"><input type="checkbox" checked={ruleActive} onChange={(event) => setRuleActive(event.target.checked)} />Rule is active</label><div className="student-form-actions"><button className="primary-button" type="submit" disabled={saving}>{saving ? "Saving…" : "Save rule"}</button></div></form>}
          {loading && rules.length === 0 ? <p className="module-state" role="status">Loading point rules…</p> : rules.length === 0 ? <p className="module-state">No point rules have been configured.</p> : <div className="student-table-wrap"><table className="student-table"><thead><tr><th>Rule</th><th>Points</th><th>Status</th><th>Actions</th></tr></thead><tbody>{rules.map((rule) => <tr key={rule.id}><td>{rule.name}<small className="point-rule-description">{rule.description}</small></td><td>{rule.points > 0 ? `+${rule.points}` : rule.points}</td><td>{rule.is_active ? "Active" : "Retired"}</td><td>{canManage && <button className="quiet-button" type="button" onClick={() => startRule(rule)}>Edit</button>}</td></tr>)}</tbody></table></div>}
        </>
      )}

      {tab === "ledger" && (
        <>
          {canManage && <form className="student-form point-award-form" onSubmit={(event) => void createAward(event)}><h2>Award points</h2><div className="student-form-grid"><label>House<select required value={houseId} onChange={(event) => setHouseId(event.target.value)}><option value="">Select a house</option>{houses.map((house) => <option key={house.id} value={house.id}>{house.name}</option>)}</select></label><label>Event (optional source)<select value={eventId} onChange={(event) => setEventId(event.target.value)}><option value="">No event</option>{events.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select></label><label>Rule (optional source)<select value={ruleId} onChange={(event) => setRuleId(event.target.value)}><option value="">No rule</option>{rules.filter((rule) => rule.is_active).map((rule) => <option key={rule.id} value={rule.id}>{rule.name} ({rule.points > 0 ? `+${rule.points}` : rule.points})</option>)}</select></label><label>Points<input required type="number" step={1} value={awardPoints} onChange={(event) => setAwardPoints(event.target.value)} /></label><label className="point-description-field">Remarks<input required maxLength={300} value={remarks} onChange={(event) => setRemarks(event.target.value)} /></label></div><div className="student-form-actions"><button className="primary-button" type="submit" disabled={saving}>{saving ? "Saving…" : "Award points"}</button></div></form>}
          {voiding && <div className="module-confirm" role="alertdialog"><h2>Void award of {voiding.points} points?</h2><p>The original award remains in the ledger; enter a reason for the reversal.</p><label>Void reason<input required maxLength={300} value={voidReason} onChange={(event) => setVoidReason(event.target.value)} /></label><button className="danger-button" disabled={saving || !voidReason.trim()} type="button" onClick={() => void voidAward()}>Confirm void</button><button className="quiet-button" type="button" onClick={() => setVoiding(null)}>Cancel</button></div>}
          {loading && awards.length === 0 ? <p className="module-state" role="status">Loading point ledger…</p> : awards.length === 0 ? <p className="module-state">No point awards have been recorded.</p> : <><div className="student-table-wrap"><table className="student-table"><thead><tr><th>House</th><th>Points</th><th>Source / remarks</th><th>Awarded</th><th>Status</th><th>Action</th></tr></thead><tbody>{awards.map((award) => <tr key={award.id}><td><HouseBadge name={award.house?.name ?? `House ${award.house_id}`} /></td><td>{award.points > 0 ? `+${award.points}` : award.points}</td><td>{award.rule?.name ?? award.event?.title ?? "Manual"} · {award.remarks}</td><td>{award.awarded_at ? new Date(award.awarded_at).toLocaleDateString() : "—"}</td><td>{award.voided_at ? `Voided: ${award.void_reason}` : "Active"}</td><td>{canManage && !award.voided_at && <button className="danger-button" type="button" onClick={() => { setVoiding(award); setVoidReason(""); }}>Void</button>}</td></tr>)}</tbody></table></div><div className="student-pagination"><span>Page {page} of {lastPage}</span><div><button className="quiet-button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</button><button className="quiet-button" disabled={page >= lastPage} onClick={() => setPage((value) => value + 1)}>Next</button></div></div></>}
        </>
      )}
    </section>
  );
}
