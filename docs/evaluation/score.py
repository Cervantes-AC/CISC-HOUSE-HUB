"""Score the user acceptance surveys and the check-in field trial. Standard library only.

    python score.py sus sus_responses.csv
    python score.py iso iso25010_responses.csv
    python score.py trial field_trial.csv
    python score.py --self-check

Enter only real answers from people who gave written consent.
"""
import csv
import statistics
import sys

ISO_BANDS = [(4.20, "Excellent"), (3.40, "Very Good"), (2.60, "Good"), (1.80, "Fair"), (1.00, "Poor")]


def sus_score(answers):
    """Brooke (1996): odd items score answer-1, even items 5-answer; the sum times 2.5 gives 0-100."""
    if len(answers) != 10 or any(a not in range(1, 6) for a in answers):
        raise ValueError(f"SUS needs ten answers from 1 to 5, got {answers}")
    return 2.5 * sum(a - 1 if i % 2 == 0 else 5 - a for i, a in enumerate(answers))


def iso_band(mean):
    value = round(mean + 1e-9, 2)
    return next(label for low, label in ISO_BANDS if value >= low)


def trial_summary(rows):
    """rows: (should_accept, was_accepted, response_ms or None)."""
    good = [r for r in rows if r[0]]
    bad = [r for r in rows if not r[0]]
    times = [r[2] for r in rows if r[2] is not None]
    return {
        "trials": len(rows),
        "accuracy_pct": 100 * sum(r[0] == r[1] for r in rows) / len(rows),
        "false_acceptance_pct": 100 * sum(r[1] for r in bad) / len(bad) if bad else None,
        "false_rejection_pct": 100 * sum(not r[1] for r in good) / len(good) if good else None,
        "mean_response_ms": statistics.mean(times) if times else None,
    }


def read(path):
    with open(path, newline="", encoding="utf-8-sig") as handle:
        rows = [r for r in csv.DictReader(handle) if any((v or "").strip() for v in r.values())]
    if not rows:
        sys.exit(f"{path} has no answers yet.")
    return rows


def main(argv):
    if argv == ["--self-check"]:
        return self_check()
    if len(argv) != 2:
        sys.exit(__doc__)
    kind, path = argv
    rows = read(path)

    if kind == "sus":
        scores = [sus_score([int(r[f"q{i}"]) for i in range(1, 11)]) for r in rows]
        print(f"n={len(scores)} mean SUS={statistics.mean(scores):.1f}"
              + (f" sd={statistics.stdev(scores):.1f}" if len(scores) > 1 else ""))
        print("68 is about average; 80 or more is good.")
    elif kind == "iso":
        groups = {}
        for column in rows[0]:
            if column != "respondent":
                groups.setdefault(column.rsplit("_", 1)[0], []).append(column)
        everything = []
        for name, columns in groups.items():
            values = [int(r[c]) for r in rows for c in columns]
            if any(v not in range(1, 6) for v in values):
                sys.exit(f"{name}: answers must be 1 to 5")
            everything += values
            print(f"{name:24} n={len(rows)} mean={statistics.mean(values):.2f} {iso_band(statistics.mean(values))}")
        print(f"{'overall':24} n={len(rows)} mean={statistics.mean(everything):.2f} {iso_band(statistics.mean(everything))}")
    elif kind == "trial":
        parsed = []
        for r in rows:
            expected, actual = r["should_accept"].strip().lower(), r["result"].strip().lower()
            if expected not in ("yes", "no") or actual not in ("accepted", "rejected"):
                sys.exit(f"bad row: {r}")
            ms = (r.get("response_ms") or "").strip()
            parsed.append((expected == "yes", actual == "accepted", int(ms) if ms else None))
        for key, value in trial_summary(parsed).items():
            print(f"{key}: {value:.1f}" if isinstance(value, float) else f"{key}: {value}")
    else:
        sys.exit(__doc__)


def self_check():
    assert sus_score([5, 1] * 5) == 100
    assert sus_score([1, 5] * 5) == 0
    assert sus_score([3] * 10) == 50
    assert [iso_band(v) for v in (4.2, 4.19, 3.4, 2.6, 1.8, 1.0)] == ["Excellent", "Very Good", "Very Good", "Good", "Fair", "Poor"]
    result = trial_summary([(True, True, 100), (True, False, 300), (False, False, None), (False, True, None)])
    assert result == {"trials": 4, "accuracy_pct": 50.0, "false_acceptance_pct": 50.0,
                      "false_rejection_pct": 50.0, "mean_response_ms": 200}
    print("self-check passed")


if __name__ == "__main__":
    main(sys.argv[1:])
