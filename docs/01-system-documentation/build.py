"""Builds System_Documentation.docx from the text below and from project facts.

    python build.py <openapi.json> <junit.xml>

openapi.json: php artisan scramble:export      junit.xml: php artisan test --log-junit junit.xml
Text in [TEAM: ...] is highlighted in the result and must be replaced with real content.
"""
import json
import re
import subprocess
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK, WD_COLOR_INDEX
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Mm, Pt, RGBColor
from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).parent
DOCS = HERE.parent
OPENAPI, JUNIT = Path(sys.argv[1]), Path(sys.argv[2])
spec = json.loads(OPENAPI.read_text(encoding="utf-8"))

# ---------------------------------------------------------------- diagrams
FONT = ImageFont.truetype("C:/Windows/Fonts/times.ttf", 34)
BOLD = ImageFont.truetype("C:/Windows/Fonts/timesbd.ttf", 36)


def canvas(w, h):
    image = Image.new("RGB", (w, h), "white")
    return image, ImageDraw.Draw(image)


def box(d, xy, title, lines=()):
    d.rectangle(xy, outline="black", width=3)
    rows = [(title, BOLD)] + [(x, FONT) for x in lines]
    y = (xy[1] + xy[3]) / 2 - 22 * (len(rows) - 1)
    for text, font in rows:
        d.text(((xy[0] + xy[2]) / 2, y), text, font=font, fill="black", anchor="mm")
        y += 44


def arrow(d, a, b, label=""):
    d.line([a, b], fill="black", width=3)
    length = ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2) ** 0.5
    ux, uy = (b[0] - a[0]) / length, (b[1] - a[1]) / length
    d.polygon([b, (b[0] - 18 * ux - 9 * uy, b[1] - 18 * uy + 9 * ux),
               (b[0] - 18 * ux + 9 * uy, b[1] - 18 * uy - 9 * ux)], fill="black")
    if label:
        d.text(((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 24), label, font=FONT, fill="black", anchor="mm")


def diagrams():
    folder = DOCS / "diagrams"
    folder.mkdir(exist_ok=True)

    im, d = canvas(1600, 820)
    box(d, (20, 20, 500, 200), "Web client", ("React, session cookie",))
    box(d, (560, 20, 1040, 200), "Mobile client", ("Expo, bearer token",))
    box(d, (1100, 20, 1580, 200), "Desktop client", ("Electron, scoped token",))
    box(d, (300, 340, 1300, 560), "Laravel REST API /api/v1", ("authentication, validation, policies", "services, audit log, QR and geofence check"))
    box(d, (500, 680, 1100, 800), "PostgreSQL 17")
    for x in (260, 800, 1340):
        arrow(d, (x, 200), (800 + (x - 800) * 0.65, 338))
    arrow(d, (800, 560), (800, 678))
    im.save(folder / "architecture.png", dpi=(300, 300))

    im, d = canvas(1600, 760)
    box(d, (20, 300, 330, 440), "Browser or app", ("HTTPS",))
    box(d, (450, 300, 800, 440), "Tailscale Funnel", ("public address",))
    d.rectangle((880, 40, 1580, 720), outline="black", width=2)
    d.text((1230, 80), "Docker Compose host", font=BOLD, fill="black", anchor="mm")
    box(d, (930, 130, 1230, 250), "web", ("Nginx, SPA",))
    box(d, (1260, 300, 1540, 420), "app", ("PHP-FPM",))
    box(d, (1260, 560, 1540, 680), "db", ("PostgreSQL",))
    box(d, (930, 300, 1190, 420), "scheduler")
    box(d, (930, 560, 1190, 680), "backup", ("daily dump",))
    arrow(d, (330, 370), (448, 370))
    arrow(d, (800, 370), (928, 200))
    arrow(d, (1230, 220), (1360, 298), "/api")
    arrow(d, (1400, 420), (1400, 558))
    arrow(d, (1190, 400), (1290, 558))
    arrow(d, (1190, 620), (1258, 620))
    im.save(folder / "deployment.png", dpi=(300, 300))

    im, d = canvas(1600, 900)
    columns = {"Student": 180, "Web app": 600, "API": 1030, "Database": 1430}
    for name, x in columns.items():
        box(d, (x - 150, 20, x + 150, 110), name)
        d.line([(x, 110), (x, 880)], fill="gray", width=2)
    steps = [("Student", "Web app", "1. email and password"), ("Web app", "API", "2. GET /sanctum/csrf-cookie"),
             ("Web app", "API", "3. POST /api/v1/auth/login"), ("API", "Database", "4. find user, check hash"),
             ("Database", "API", "5. user row"), ("API", "Web app", "6. session cookie, profile"),
             ("Web app", "Student", "7. requested page")]
    for i, (a, b, label) in enumerate(steps):
        y = 200 + i * 100
        arrow(d, (columns[a], y), (columns[b], y), label)
    im.save(folder / "login-sequence.png", dpi=(300, 300))

    im, d = canvas(1600, 1000)
    actors = [("Student", 110), ("House officer", 360), ("Faculty", 610), ("Administrator", 860)]
    cases = [("Check in to an event", [0]), ("View standings and notices", [0, 1, 2, 3]), ("Manage events", [1, 3]),
             ("Show check-in code", [1, 2, 3]), ("Record attendance", [1, 3]), ("Award points", [1, 3]),
             ("View reports", [1, 2, 3]), ("Manage students and houses", [3]), ("Manage accounts, audit log", [3])]
    for name, y in actors:
        box(d, (20, y - 50, 360, y + 50), name)
    for i, (title, who) in enumerate(cases):
        y = 70 + i * 106
        d.ellipse((900, y - 44, 1560, y + 44), outline="black", width=3)
        d.text((1230, y), title, font=FONT, fill="black", anchor="mm")
        for a in who:
            d.line([(360, actors[a][1]), (900, y)], fill="black", width=2)
    im.save(folder / "use-case.png", dpi=(300, 300))


def work_log():
    """Gantt chart of when each area of the repository was worked on, from Git history."""
    import collections
    import datetime
    log = subprocess.run(["git", "log", "--all", "--no-merges", "--date=short", "--name-only", "--format=@@%ad"],
                         cwd=DOCS.parent, capture_output=True, text=True, encoding="utf-8", check=True).stdout
    def area(f):
        for prefix, name in (("backend/", "Backend API"), ("frontend/web/", "Web app"), ("frontend/desktop/", "Desktop app"),
                             ("frontend/mobile/", "Mobile app"), ("infra/", "Deployment and CI"), (".github/", "Deployment and CI"),
                             ("docs/", "Documents")):
            if f.startswith(prefix):
                return name
        return "Documents" if f.endswith(".md") else None
    days = collections.defaultdict(set)
    date = None
    for line in log.splitlines():
        if line.startswith("@@"):
            date = datetime.date.fromisoformat(line[2:])
        elif line.strip() and area(line.strip()):
            days[area(line.strip())].add(date)
    names = ["Backend API", "Web app", "Desktop app", "Mobile app", "Deployment and CI", "Documents"]
    start = min(min(v) for v in days.values())
    end = max(max(v) for v in days.values())
    span = (end - start).days + 1
    im, d = canvas(1700, 160 + 110 * len(names))
    left, right = 420, 1650
    x = lambda day: left + (day - start).days / span * (right - left)
    for i, name in enumerate(names):
        y = 150 + 110 * i
        d.text((20, y), name, font=FONT, fill="black", anchor="lm")
        d.line([(left, y), (right + 12, y)], fill="gray", width=2)
        for day in days[name]:
            d.line([(x(day) + 6, y - 20), (x(day) + 6, y + 20)], fill="black", width=3)
    day = start
    while day <= end:
        d.line([(x(day), 90), (x(day), 110)], fill="black", width=2)
        d.text((x(day), 70), f"{day.day} {day.strftime('%b')}", font=ImageFont.truetype("C:/Windows/Fonts/times.ttf", 26), fill="black", anchor="mm")
        day += datetime.timedelta(days=7)
    (DOCS / "diagrams").mkdir(exist_ok=True)
    im.save(DOCS / "diagrams" / "work-log.png", dpi=(300, 300))
    return start, end, {k: (min(v), max(v), len(v)) for k, v in days.items()}


# ---------------------------------------------------------------- generated tables
def table(headers, rows):
    clean = lambda v: str(v).replace("|", "/").replace("\n", " ").strip() or " "
    out = ["| " + " | ".join(headers) + " |", "|" + "---|" * len(headers)]
    out += ["| " + " | ".join(clean(v) for v in row) + " |" for row in rows]
    return "\n".join(out) + "\n"


def data_dictionary():
    text = (DOCS / "DATABASE_SCHEMA.md").read_text(encoding="utf-8").replace("\r\n", "\n")
    body = text[text.index("## Tables"):]
    skip = {"cache", "cache_locks", "job_batches", "jobs", "failed_jobs", "migrations", "refresh_tokens"}
    parts = []
    for block in re.split(r"\n(?=### )", body)[1:]:
        name, rest = block.split("\n", 1)
        name = name[4:].strip()
        if name in skip:
            continue
        rest = re.split(r"\n## ", rest)[0]
        parts.append(f"### {name}\n{rest.strip()}\n")
    return "\n".join(parts)


def api_appendix():
    rows = []
    for path, operations in spec["paths"].items():
        for method, op in operations.items():
            if method not in ("get", "post", "put", "patch", "delete"):
                continue
            codes = ", ".join(sorted(op.get("responses", {})))
            public = path in ("/health", "/v1/health") or path.startswith("/v1/public")
            rows.append((method.upper(), "/api" + path, op.get("summary") or op.get("operationId", ""),
                         codes, "public" if public else "see Table 3.2"))
    return table(["Method", "Path", "Summary or operation", "Documented codes", "Access"], rows), len(rows)


def test_results():
    suites = {}
    for case in ET.parse(JUNIT).getroot().iter("testcase"):
        suite = (case.get("class") or case.get("classname") or "").split("\\")[-1].split(".")[-1]
        ok = not any(child.tag in ("failure", "error") for child in case)
        suites.setdefault(suite, []).append((case.get("name").replace("test_", "").replace("_", " "), "Pass" if ok else "FAIL"))
    total = sum(len(v) for v in suites.values())
    failed = sum(r == "FAIL" for v in suites.values() for _, r in v)
    return suites, total, failed


diagrams()
log_start, log_end, log_areas = work_log()
api_table, api_count = api_appendix()
suites, backend_total, backend_failed = test_results()
summary_rows = [(s, len(v), sum(r == "Pass" for _, r in v)) for s, v in sorted(suites.items())]
cases = []
number = 0
for suite, items in sorted(suites.items()):
    for name, result in items:
        number += 1
        cases.append((f"TC-{number:03d}", suite, name, result))


def shot(path, caption, width="5.4in"):
    return f"![{caption}](../screenshots/{path}){{width={width}}}\n"


def diagram(path, caption):
    return f"![{caption}](../diagrams/{path}){{width=5.6in}}\n"


RTM = [
    ("FR-01 Sign in and sign out", "POST /api/v1/auth/login, /auth/token, /desktop/auth/login", "Sign in", "LoginTest, TokenLoginTest, DesktopAuthTest"),
    ("FR-02 Register and be approved", "POST /auth/register, /users/{user}/approve", "Create account, User Accounts", "RegistrationTest, UserAccountLifecycleTest"),
    ("FR-03 Reset a password", "POST /auth/forgot-password, /reset-password", "Forgot password", "PasswordResetTest"),
    ("FR-04 Manage students", "/students", "Students", "StudentCrudTest"),
    ("FR-05 Manage houses", "/houses", "Houses", "HouseManagementTest, DeleteWithHistoryTest"),
    ("FR-06 Assign and transfer", "POST /house-assignments", "Students, House assignments", "HouseAssignmentTest"),
    ("FR-07 Manage events", "/events, /events/{event}/status", "Events", "EventManagementTest"),
    ("FR-08 QR and geofence check-in", "GET /events/{event}/qr-token, POST /attendance/verify", "Venue QR, Check in", "QrCheckInTest, ShortCodeCheckInTest"),
    ("FR-09 Manual attendance", "/events/{event}/attendance", "Attendance", "AttendanceManualTest"),
    ("FR-10 Points and rankings", "/point-awards, /point-rules, /rankings", "Points, Rankings", "PointAwardTest, PointRuleTest"),
    ("FR-11 Announcements and notices", "/announcements, /notifications", "Announcements, Notifications", "AnnouncementTest, NotificationTest"),
    ("FR-12 Reports", "/reports/membership, /reports/attendance", "Reports", "MembershipReportTest, AttendanceReportTest"),
    ("FR-13 Account administration", "/users and its actions", "User Accounts", "UsersManagementTest, UsersAccessTest"),
    ("FR-14 Public standings", "/public/houses, /public/rankings", "Landing page", "PublicInfoTest"),
]
for requirement in RTM:
    for name in requirement[3].split(", "):
        assert name in suites, f"traceability names a missing test class: {name}"

TEXT = f"""
::: {{custom-style="Front"}}
Abstract
:::

College house programs need dependable records of membership, event attendance and points. Paper sign-in sheets can be filled in for absent students, and separate files make standings hard to audit. This document describes CISC House Hub, a system for the three houses of the College of Information Sciences and Computing: Java, Python and Perl. A Laravel REST API with a PostgreSQL database serves a React web application, an Expo mobile application and an Electron desktop application. The enabling technology is server-validated check-in. A short code derived with HMAC-SHA256 rotates at a set interval, and the server accepts it only from an eligible student whose reported position is inside the venue geofence with acceptable accuracy. Business rules are enforced by server-side policies, transactions and database constraints, and points are voided rather than edited. In local testing, the backend suite ran {backend_total} tests with {backend_failed} failures and 93.2 percent line coverage, and the web, desktop and mobile suites also passed. The system is deployed with Docker Compose behind a public HTTPS address. User acceptance testing and field accuracy of the geofence check have not yet been measured. [TEAM: after evaluation, add the System Usability Scale score and check-in accuracy, and keep this abstract between 200 and 300 words.]

::: {{custom-style="Front"}}
Acknowledgment
:::

The authors thank their instructor, Mr. Rinante Buntod of the College of Information Sciences and Computing, Central Mindanao University, for guidance throughout the project. [TEAM: thank the user testers and anyone else who helped.]

**Declaration of AI tools.** Claude Code (Anthropic) was used for parts of the project. Git history shows commits with a Claude co-author line. It was used to review and fix code, add automated tests, configure Docker and continuous integration, and draft this document, the user manual and the research paper from the project's source code. Results quoted here come from commands that were run on the project. The research paper states that Claude Code was used for the same kinds of work and also to set up the CI/CD pipeline and deployment. [TEAM: list every other AI tool, what each member used AI for, and how the team checked the output. Each member must be able to explain the submitted code and text.]

::: {{custom-style="Front"}}
Approval Sheet
:::

This System Documentation of **CISC House Hub**, prepared by Aaron Clyde C. Cervantes, Gabriel Francis Araneta and John Rio Pinatacan for ITSD 85, Special Topics in Software Development, is approved.

\\

________________________________

**Rinante M. Buntod**, Subject Instructor

Date: ______________

# Introduction

## Background

The College of Information Sciences and Computing groups its students into three houses named Java, Python and Perl. The program has to answer who belongs to each house, who attended each event, how many points each house has and who changed a record. At present, the officer of each house writes down every attendance record by hand and calculates the points of each house for their own records. [TEAM: add evidence from the intended users, such as interviews, sample sheets or examples of errors.]

## Problem Statement

Attendance and points affect house standings, so both must be hard to falsify and easy to explain. A signature sheet can be signed for another person, and a printed QR code can be photographed and forwarded. Records kept in separate files can disagree, and a changed total leaves no trace of who changed it or why.

## Objectives

**General objective.** To develop a secure multi-platform system for managing a college house program.

**Specific objectives.**

1. Keep student records, house membership and transfers with a preserved history.
2. Record attendance with rotating QR codes and a geofence check made by the server, with an accountable manual fallback.
3. Compute house standings from an auditable point ledger.
4. Enforce role-based access on the server for the web, mobile and desktop clients.
5. Evaluate the system with automated tests, a check-in field trial and user acceptance testing.

## Scope and Limitations

The system covers accounts, students, houses, assignments, events, attendance, points, announcements, notifications, reports and an audit log. It does not include biometric identification, continuous location tracking, payments or messaging between users. The mobile application serves students and house officers and has no registration or password recovery. The desktop application serves administrators and has no notification inbox. There are no push notifications or live updates. Check-in relies on the position reported by the phone, so a falsified position with a code relayed at the same time could pass.

## Significance

Students can see how their house stands and why. House officers record activity once and see it on every client. Administrators and faculty can trace each change to a person and a time. The college keeps one consistent record in place of separate sheets.

## Definition of Terms

{table(["Term", "Meaning in this system"], [
    ("House", "One of the three student groups: Java, Python or Perl."),
    ("House officer", "A user who manages activity for one house."),
    ("Assignment", "A student's membership of a house for a period of time."),
    ("Geofence", "A circle around the venue, given by a centre and a radius in metres."),
    ("Rotating code", "A check-in code that changes every rotation period."),
    ("Check-in attempt", "A logged try at self check-in, accepted or rejected."),
    ("Point ledger", "The list of point awards. Entries are voided, never edited."),
    ("Audit log", "An append-only record of administrative actions."),
])}

# Review of Related Literature and Systems

## Web Interfaces and API Design

The system follows the resource-oriented style described as REST, in which clients act on resources through a uniform interface [1]. HTTP semantics, including the meaning of methods and status codes, are defined in RFC 9110 [2]. RFC 9457 defines a standard format for error details in HTTP APIs [3]. CISC House Hub uses its own JSON error object, which carries a code, a message and field details. The interface is described with OpenAPI 3.1 [4], generated from the source code so that it stays close to the implementation.

## Security and Access Control

Role-based access control assigns permissions to roles instead of individuals [5], and a NIST standard model was proposed for it [6]. The OWASP Top 10 places broken access control first among web application risks [7], and the Application Security Verification Standard lists testable requirements [8]. NIST SP 800-63B-4 gives guidance on authentication and authenticator management [9]. Current OAuth security practice recommends limiting the privileges of access tokens [10]; the system applies the same idea with token abilities.

## Time-Based Codes and Location

HMAC authenticates a message with a hash function and a secret key [11]. TOTP applies HMAC to a time counter to make one-time passwords [12]. The check-in codes use a similar time window but are not an implementation of TOTP. Distance between two points on a sphere is computed with the haversine formula [13]. Positions from phones carry error; a study of assisted GPS on high-sensitivity phones found them less accurate than regular GPS units, with larger errors indoors [14]. QR codes are a standardized symbology that phone cameras can read [15]. Masalha and Hirzallah described a student attendance system based on scanning QR codes with phones [16].

## Quality and Usability

ISO/IEC 25010 defines a model of product quality [17]. The System Usability Scale is a ten-item measure of perceived usability [18]. WCAG 2.2 gives success criteria for accessible web content [19]. The application stack is documented by Laravel [20], PostgreSQL [21] and React [22].

## Existing Systems

The team compared CISC House Hub with six systems, using their published descriptions. A table entry states only what the source reports. NR means not reported by the source, and a dash means not applicable. This comparison is the one in the team's research paper, and the entries have not been checked again for this document.

Four research prototypes [16], [23]-[25] verify presence with a QR code and a location check. Two of them limit the life of the code and bind each account to a registered phone [23], [24], which CISC House Hub does not do. These prototypes treat attendance as a stand-alone function and do not report role-based access, an audit trail or house points. Anthology Engage [26] is a commercial platform that manages student organizations and records event attendance by scanning a personal event pass that each student carries, so it needs no venue code or geofence. LiveSchool House Points [27] keeps house standings and lets staff award points, but it does not record event attendance.

{table(["System", "Rotating code", "Geofence", "House points", "Roles", "Audit trail", "Cost"], [
    ("Masalha and Hirzallah [16]", "Per session", "Yes", "No", "NR", "NR", "Prototype"),
    ("Nwabuwe et al. [23]", "20 s", "Polygon", "No", "NR", "NR", "Prototype"),
    ("AttendEase [24]", "Time-limited", "50 m", "No", "NR", "NR", "Prototype"),
    ("Ayop et al. [25]", "NR", "GPS", "No", "NR", "NR", "Prototype"),
    ("Anthology Engage [26]", "No (pass)", "NR", "NR", "Yes", "NR", "Subscription"),
    ("LiveSchool House Points [27]", "-", "-", "Yes", "Yes", "NR", "Commercial"),
    ("CISC House Hub", "10-300 s", "Radius and accuracy", "Ledger", "4 roles", "Append-only", "No license fee"),
])}

## Synthesis

The literature supports combining a time-limited code with a location check, while showing that location alone is imprecise and that neither proves who holds the phone. The design therefore limits the accepted time window, requires a reported accuracy limit, logs every attempt for evaluation, and keeps a manual path that records who acted and why. Compared with the systems above, CISC House Hub treats attendance not as an isolated tool but as one transaction in a house program that also manages membership, points, announcements and reports, with server-side roles and an append-only audit trail.

# Requirements Specification

## Users and Roles

Four roles use the system: administrator, house officer, faculty and student.

{diagram("use-case.png", "Use case diagram")}

## Functional Requirements

{table(["ID", "User story", "Acceptance criteria"], [
    ("FR-01", "As a user, I want to sign in so that I can use my role's functions.", "Correct credentials of an active account succeed; others get the same refusal."),
    ("FR-02", "As a student, I want to register so that I can join.", "The account stays inactive until an administrator approves it."),
    ("FR-03", "As a user, I want to reset my password.", "The reply is the same whether or not the account exists."),
    ("FR-04", "As an administrator, I want to manage students.", "Student numbers are unique; deactivation keeps history."),
    ("FR-05", "As an administrator, I want to manage houses.", "A house that other records use cannot be deleted."),
    ("FR-06", "As an administrator, I want to assign and transfer students.", "A student has at most one open assignment."),
    ("FR-07", "As an officer, I want to run events for my house.", "Status changes follow the allowed transitions."),
    ("FR-08", "As a student, I want to check in at a venue.", "Only a current code from an eligible student inside the geofence is accepted, once per event."),
    ("FR-09", "As an officer, I want to record attendance by hand.", "A reason is required and audited."),
    ("FR-10", "As an officer, I want to award points.", "Each award names an event or rule; mistakes are voided."),
    ("FR-11", "As an officer, I want to publish announcements.", "Only the intended audience sees and is notified."),
    ("FR-12", "As staff, I want reports.", "Officers see their own house; ranges are at most 365 days."),
    ("FR-13", "As an administrator, I want to control accounts.", "Suspension ends access; accounts are never deleted."),
    ("FR-14", "As a visitor, I want to see house standings.", "No student data is public."),
])}

## Roles and Permissions Matrix

{table(["Area", "Admin", "House officer", "Faculty", "Student"], [
    ("Users", "Manage", "Own record", "Own record", "Own record"),
    ("Students", "Read, write", "Read own house", "Read", "Own record"),
    ("Events", "All", "Create for own house, edit own", "Read", "Read non-draft"),
    ("Show check-in code", "All", "Own or participating", "Own or participating", "No"),
    ("QR self check-in", "No", "No", "No", "Yes"),
    ("Manual attendance", "Yes", "Own-house students", "No", "No"),
    ("Point awards", "Grant, void", "Own house; void own", "No", "No"),
    ("Announcements", "All", "Own house, own posts", "Read", "General and own house"),
    ("Reports", "All", "Own house", "Yes", "No"),
    ("Audit log", "Yes", "No", "No", "No"),
])}

## Non-Functional Requirements

{table(["ID", "Area", "Requirement and how it is met"], [
    ("NFR-01", "Security", "Hashed passwords, server-side policies, validation on writes, rate limits on sign-in, check-in and account actions."),
    ("NFR-02", "Privacy", "Only the computed distance and reported accuracy of a check-in are stored, not coordinates."),
    ("NFR-03", "Performance", "List endpoints are paged, at most 100 rows. Attendance reports need optimization for many events. Load has not been measured."),
    ("NFR-04", "Usability", "Responsive web layout; automated accessibility scans on selected web pages. Usability with users is not yet measured."),
    ("NFR-05", "Availability", "Containers restart unless stopped; database data is kept in a volume and dumped daily."),
    ("NFR-06", "Maintainability", "One API for all clients, versioned migrations, automated tests and lint in continuous integration."),
])}

## Requirements Traceability Matrix

Each functional requirement is linked to its endpoints, screens and backend test classes. The build fails if a named test class is absent from the test results.

{table(["Requirement", "API", "Screen", "Test classes"], RTM)}

# System Design

## Architecture

{diagram("architecture.png", "System architecture")}

Controllers are thin. Form requests validate input, policies authorize access, and services hold transactional business rules and audit logging. A helper shapes responses. The clients repeat only display logic and pre-checks; the server decides.

## Deployment View

{diagram("deployment.png", "Deployment diagram")}

## Database Design

PostgreSQL holds the data. Constraints enforce key rules: one open house assignment per student, one attendance record per student and event, a required officer and reason for manual attendance, and a required distance for QR attendance. Triggers prevent deleting users and changing audit rows. House standings come from a view that ignores voided awards.

![Entity relationship diagram](../CISC%20House%20Hub%20ER%20Diagram.png){{width=5.6in}}

## Data Dictionary

The tables below were generated from the project's migrations on a local test database.

{data_dictionary()}

## API Design

Resources are under `/api/v1` with plural names. Successful responses wrap results in `data`; lists add `meta` with the current page, page size, total and total pages. Lists accept `page`, `limit` or `per_page`, `sort`, and resource filters. Errors carry `message`, optional field `errors`, and an `error` object with a code, message and details.

{table(["Status", "Meaning"], [("200", "Success"), ("201", "Created, with a Location header where the resource has its own address"), ("204", "Success with no body"), ("400", "Invalid input"), ("401", "Not signed in or wrong credentials"), ("403", "Not allowed"), ("404", "Not found"), ("409", "Duplicate or conflict"), ("422", "Business rule failed"), ("429", "Too many requests"), ("500", "Unexpected error without a stack trace in production")])}

## User Interface Design

The three clients share a visual system called House Standards: common colours, house crests and wording for standings. [TEAM: add the wireframes beside the final screens.]

{shot("web/public/01-landing.png", "Web landing page")}

{shot("web/admin/01-dashboard.png", "Web administrator dashboard")}

{shot("web/student/04-check-in.png", "Web student check-in")}

{shot("desktop/07-events.png", "Desktop event management")}

{shot("mobile/02-student-home.png", "Mobile student home", "2.3in")}

{shot("mobile/09-officer-qr-code.png", "Mobile officer check-in code", "2.3in")}

## Security Design

{diagram("login-sequence.png", "Sequence diagram of web sign-in")}

The web client uses a session cookie with a CSRF token. Mobile tokens last 14 days and carry the mobile ability. On mobile, every user may sign out, mark notifications read, change their own name and change their password; a student may also check in; a house officer may also create and change events, record or remove attendance, award or void points and publish announcements, only for their own house. Faculty and administrators cannot use mobile; desktop tokens last 30 days and carry named permissions. Suspension, rejection, deactivation and password reset delete the account's tokens and sessions. Requests pass authentication, an active-account check, client-specific limits and resource policies. The request log records method, path, status, duration and user id, without query strings, headers or bodies.

## Design of the Technology Integration

For each event the server keeps a secret and a rotation period of 10 to 300 seconds, 30 by default. For Unix time t and period r, the window is the whole part of t divided by r. The code is the first 16 hexadecimal characters of HMAC-SHA256, keyed by the secret, over the event id and window. A six-digit alternative is derived with a separate input. The current and previous windows are accepted; matches up to five windows old are reported as expired.

The server checks, in order: the event is open; the student has a participating house; no attendance exists yet; the code is current and not already used by the student; a geofence and a location are present; the reported accuracy is within the limit (50 m by default); and the haversine distance is within the radius. Accepted check-ins write attendance, attempt and audit rows in one transaction. Rejected attempts are logged with a reason. The log keeps the user, window reference, result, reason, distance, accuracy, response time, platform, version label and time. If automated check-in cannot be used, an authorized person records attendance with a reason. Screens say that the server makes the check-in decision.

# Implementation

## Technology Stack

{table(["Layer", "Technology", "Reason"], [
    ("API", "Laravel 12 on PHP 8.2", "Validation, policies, migrations and testing are built in."),
    ("Authentication", "Laravel Sanctum", "Cookie sessions for the web and tokens for apps."),
    ("API description", "Scramble", "Generates OpenAPI from the code."),
    ("Database", "PostgreSQL 17", "Constraints, triggers, views and transactions."),
    ("Web", "React 19, Vite, TypeScript", "Typed components and fast builds."),
    ("Mobile", "Expo, React Native", "One TypeScript code base with camera and location access."),
    ("Desktop", "Electron", "Installable administrator client."),
    ("Delivery", "Docker Compose, Nginx, GitHub Actions", "Repeatable builds and automated checks."),
])}

## Project Structure

{table(["Folder", "Contents"], [("backend/", "API, migrations, seeders and tests"), ("frontend/web/", "Web client, unit and end-to-end tests"), ("frontend/desktop/", "Desktop client and tests"), ("frontend/mobile/", "Mobile client and tests"), ("infra/", "Compose file, Nginx, database scripts"), (".github/workflows/", "CI/CD workflow"), ("docs/", "Project documents")])}

## Key Modules

{table(["Module", "Responsibility"], [("AttendanceService", "Check-in validation, attempt log and manual attendance"), ("QrTokenService", "Rotating codes, short codes and distance"), ("HouseAssignmentService", "Locked, transactional assignment and transfer"), ("PointService", "Awards, voids and rules"), ("AnnouncementService", "Draft, publish and archive"), ("NotificationService", "Audiences and in-app notices"), ("ReportService", "Membership and attendance summaries"), ("AuditLogger", "Append-only audit entries")])}

The center of the distance calculation is:

```php
$a = sin($dLat / 2) ** 2
    + cos(deg2rad($lat1)) * cos(deg2rad($lat2)) * sin($dLon / 2) ** 2;

return $earthRadiusM * 2 * atan2(sqrt($a), sqrt(1 - $a));
```

## Coding Standards and Git Workflow

Project standards are in `docs/project docu/`. PHP is formatted and checked with Laravel Pint, and the web client with ESLint and TypeScript. Work is done on branches and merged through pull requests. [TEAM: confirm that the branch ruleset on main requires a pull request and passing checks, and describe how members reviewed each other's work.]

## Open-Source Credits

Laravel, Sanctum, Scramble, React, React Native, Expo, Electron, Vite, TanStack Query, Tailwind CSS and react-native-qrcode-svg are used under the MIT License; qrcode.react and Lucide under the ISC License; PostgreSQL under the PostgreSQL License; Nginx under a two-clause BSD license; and the Bricolage Grotesque and Source Sans 3 fonts under the SIL Open Font License 1.1.

# Testing and Evaluation

## Test Plan

Backend feature tests run against a dedicated PostgreSQL database and cover success and failure cases. The web client has unit tests and browser tests with accessibility scans. Desktop and mobile logic is tested with the Node test runner. Scripted simulations exercised check-in and other actions across clients against a running API.

## Automated Test Results

All runs were local, on 2 December 2026.

{table(["Suite", "Result"], [("Backend (PHPUnit)", f"{backend_total - backend_failed} of {backend_total} passed"), ("Backend line coverage (PCOV, PHP 8.2 container)", "93.2 percent"), ("Web unit (Vitest)", "94 passed"), ("Desktop", "74 passed"), ("Mobile", "20 passed"), ("Web end-to-end (Playwright)", "10 passed on 2 December 2026")])}

For the deployed commit `a1b1a31`, the GitHub Actions run on 2 December 2026 passed all 458 tests (287 backend, 86 web, 73 desktop, 12 mobile) with 92.7 percent backend line coverage. The figures in the table are from a later local run of changes that are not yet deployed. After that, the clients were brought closer together and a further local run passed 342 backend, 100 web, 84 desktop and 32 mobile tests.

{table(["Backend test class", "Tests", "Passed"], summary_rows)}

## Integration Findings

Cross-platform testing found defects that the earlier suites had not: a scanned check-in link was lost after sign-in; wrong-typed input caused server errors; some deletions failed in the database; and long attendance lists were cut at 100 rows. Each was fixed with a test. On the Android emulator, some replies from the local development server arrived incomplete. The mobile client now retries reads and reports unconfirmed writes, but the cause is not known.

## Check-In Field Trial (T5)

[TEAM: run the trial in docs/evaluation/UAT_Kit.md at a real venue and complete the table with measured values.]

{table(["Condition", "Trials", "Correct decisions"], [("Inside geofence, current code", "", ""), ("Outside geofence", "", ""), ("Expired code", "", ""), ("Second attempt", "", ""), ("Poor GPS accuracy", "", "")])}

[TEAM: report accuracy, false acceptance rate, false rejection rate and mean response time, with venue, radius, devices and dates.]

## User Acceptance Testing

[TEAM: test with at least five target users who gave written consent. Report each task's result.]

## Usability and Quality Evaluation

[TEAM: report the number of respondents, the mean System Usability Scale score and its interpretation.]

{table(["ISO/IEC 25010 characteristic", "n", "Mean", "Interpretation"], [("Functional suitability", "", "", ""), ("Performance efficiency", "", "", ""), ("Usability", "", "", ""), ("Reliability", "", "", ""), ("Security", "", "", "")])}

# Deployment and Operations

## Infrastructure

**Current deployment.** The commit deployed on 2 December 2026 is `a1b1a31`. It runs on a developer's Windows laptop with Docker Desktop and a self-hosted runner in Ubuntu 24.04 under WSL 2. It is reachable only while the laptop is on and online with Docker Desktop and Tailscale running. A scheduled task on the laptop runs the Laravel scheduler every minute. The team's research paper reports that a backup of the deployed database was restored into a temporary container and that all 46 comparisons matched, and that outgoing email is only logged. Moving to a dedicated host and sending real email are still to do.

**Repository version.** The Compose file in the repository, which is not yet deployed, runs five services: the web server (Nginx with the built web client), the application (PHP-FPM), PostgreSQL, a scheduler and a backup job. Only the web server publishes a port, bound to the local machine. Tailscale Funnel provides the public HTTPS address https://cervantes-ac.tailea7e18.ts.net.

## CI/CD Pipeline

On a pull request to main, GitHub Actions runs backend lint and tests with coverage, and the web, desktop and mobile checks. On a push to main, when deployment is enabled, a self-hosted runner builds and starts the containers, runs migrations and verifies that `/api/health` reports the new commit and a connected database. The research paper reports that the run for `a1b1a31` passed and deployed. [TEAM: add a screenshot of a successful pipeline run.]

## Environment Variables

Names only: {", ".join("`%s`" % v for v in re.findall(r"^([A-Z_]+)=", (DOCS.parent / "infra/.env.example").read_text(encoding="utf-8"), re.M))}. The real values are kept in a file on the server and are not in the repository.

## Deploy and Rollback

Deployment follows `docs/deployment.md`. To roll back, revert the faulty change on main so that the pipeline builds the earlier code. Database changes are made forward-only in production; destructive rollback is avoided.

## Backup and Restore

The backup service dumps the database at start and daily, and removes dumps older than 14 days after a new one succeeds. Copies should also be kept off the server.

On 2 December 2026, a dump of the sample-data test database (267,546 bytes) was restored into an empty temporary database with exit code 0. Row counts of users (749), students (737), house assignments (738), events (19), attendance (1,911), point awards (36) and audit logs (212), the seven triggers and the ranking total (560) matched. [TEAM: repeat the restore with a backup from the deployed server and record it.]

## Monitoring

`/api/health` reports status, version and database connection. It answers 200 even when the database is unreachable, so monitoring must read the status field. Container logs hold one line per API request.

## Known Issues

Record edits have no version check, so the last save wins. The public health reply includes the PHP version and environment name. The attendance report issues queries for each event and house. Development packages for desktop and mobile still have moderate dependency advisories. The cause of incomplete replies seen on the emulator is unknown. The mobile officer screens and confirmation prompts were type-checked and bundled but have not been used on a device or emulator. Mobile has no reports, and faculty can use only the web client. An unknown event in a web check-in link leaves the event list blank.

# Summary, Conclusions and Recommendations

## Results Against Objectives

{table(["Objective", "Result"], [("1. Records and transfers", "Implemented and covered by automated tests."), ("2. Verified attendance", "Implemented and tested in software. Field accuracy not yet measured."), ("3. Auditable standings", "Implemented with a voidable ledger and a database view."), ("4. Server-side roles", "Implemented through policies and token abilities, with tests."), ("5. Evaluation", "Automated tests completed. Field trial and user testing pending.")])}

## Conclusions

The system joins house membership, events, attendance, points, announcements, reports and auditing behind one API used by three clients. Keeping every check-in decision on the server makes the rules consistent across clients and leaves a log for evaluation. Automated results show that the implemented rules behave as tested. They do not show usability, field accuracy or behaviour under load. [TEAM: revise these conclusions after the evaluation.]

## Recommendations

Complete the field trial and user testing. Investigate the incomplete replies on real devices against the deployed server. Add contract tests for response shapes, version checks on edits, off-server backups, notifications that arrive without refreshing, and further defenses against falsified locations.

# References

[1] R. T. Fielding, "Architectural styles and the design of network-based software architectures," Ph.D. dissertation, Univ. California, Irvine, CA, USA, 2000.

[2] R. Fielding, M. Nottingham, and J. Reschke, "HTTP semantics," IETF, RFC 9110, Jun. 2022.

[3] M. Nottingham, E. Wilde, and S. Dalal, "Problem details for HTTP APIs," IETF, RFC 9457, Jul. 2023.

[4] OpenAPI Initiative, "OpenAPI specification, version 3.1.0," 2021.

[5] R. S. Sandhu, E. J. Coyne, H. L. Feinstein, and C. E. Youman, "Role-based access control models," *Computer*, vol. 29, no. 2, pp. 38-47, 1996.

[6] D. F. Ferraiolo, R. Sandhu, S. Gavrila, D. R. Kuhn, and R. Chandramouli, "Proposed NIST standard for role-based access control," *ACM Trans. Inf. Syst. Secur.*, vol. 4, no. 3, pp. 224-274, 2001.

[7] OWASP Foundation, "OWASP Top 10:2021," 2021.

[8] OWASP Foundation, "Application Security Verification Standard 5.0," 2025.

[9] D. Temoshok et al., "Digital identity guidelines: Authentication and authenticator management," NIST SP 800-63B-4, 2025.

[10] T. Lodderstedt, J. Bradley, A. Labunets, and D. Fett, "Best current practice for OAuth 2.0 security," IETF, RFC 9700, Jan. 2025.

[11] H. Krawczyk, M. Bellare, and R. Canetti, "HMAC: Keyed-hashing for message authentication," IETF, RFC 2104, 1997.

[12] D. M'Raihi, S. Machani, M. Pei, and J. Rydell, "TOTP: Time-based one-time password algorithm," IETF, RFC 6238, 2011.

[13] R. W. Sinnott, "Virtues of the haversine," *Sky Telesc.*, vol. 68, no. 2, p. 159, 1984.

[14] P. A. Zandbergen and S. J. Barbeau, "Positional accuracy of assisted GPS data from high-sensitivity GPS-enabled mobile phones," *J. Navig.*, vol. 64, no. 3, pp. 381-399, 2011.

[15] *Information Technology, QR Code Bar Code Symbology Specification*, ISO/IEC 18004:2015.

[16] F. Masalha and N. Hirzallah, "A students attendance system using QR code," *Int. J. Adv. Comput. Sci. Appl.*, vol. 5, no. 3, 2014.

[17] *Systems and Software Engineering, SQuaRE, Product Quality Model*, ISO/IEC 25010:2023.

[18] J. Brooke, "SUS: A quick and dirty usability scale," in *Usability Evaluation in Industry*, P. W. Jordan et al., Eds. London, U.K.: Taylor & Francis, 1996, pp. 189-194.

[19] W3C, "Web Content Accessibility Guidelines (WCAG) 2.2," W3C Recommendation, 2023.

[20] Laravel, "Laravel 12 documentation," 2025. [Online]. Available: https://laravel.com/docs/12.x

[21] PostgreSQL Global Development Group, "PostgreSQL 17 documentation," 2024. [Online]. Available: https://www.postgresql.org/docs/17/

[22] Meta Platforms, "React 19," 2024. [Online]. Available: https://react.dev

[23] A. Nwabuwe, B. Sanghera, T. Alade, and F. Olajide, "Fraud mitigation in attendance monitoring systems using dynamic QR code, geofencing and IMEI technologies," *Int. J. Adv. Comput. Sci. Appl.*, vol. 14, no. 4, pp. 938-945, 2023.

[24] S. Gaftandzhieva and G. Lyavova, "AttendEase: Fraud-resistant attendance tracking in higher education using dynamic tokens and geofencing," *Int. J. Adv. Comput. Sci. Appl.*, vol. 17, no. 9, pp. 230-242, 2026.

[25] Z. Ayop, C. Y. Lin, S. Anawar, E. Hamid, and M. S. Azhar, "Location-aware event attendance system using QR code and GPS technology," *Int. J. Adv. Comput. Sci. Appl.*, vol. 9, no. 9, 2018, doi: 10.14569/IJACSA.2018.090959.

[26] Anthology Inc., "Anthology Engage." [Online]. Available: https://www.anthology.com/solutions/student-success-engagement-and-retention/engage

[27] LiveSchool, "House Points." [Online]. Available: https://whyliveschool.com/apps/house-points

# Appendices

## Appendix A. User Manual

The User Manual is a separate document, `docs/02-user-manual/User_Manual.docx`. [TEAM: append its final PDF here.]

## Appendix B. API Reference

The OpenAPI 3.1 file `docs/03-api/openapi.yaml` describes {api_count} operations. It is also served at `/api/docs`. Schemas and examples are in that file.

{api_table}

## Appendix C. Backend Test Cases

{table(["ID", "Test class", "Test case", "Result"], cases)}

## Appendix D. UAT Instrument and Anonymized Results

The instrument is in `docs/evaluation/UAT_Kit.md`. [TEAM: insert the anonymized results.]

## Appendix E. Consent Form Template

**Study:** User acceptance testing of CISC House Hub. Taking part is voluntary and you may stop at any time. Answers are stored under a code. Your name stays on this form only. Check-in stores your distance from the venue and location accuracy, not coordinates. Data are handled under Republic Act No. 10173 and signed forms are deleted on the date written below.

Name: ________________  Signature: ________________  Date: ________  Deletion date: ________

## Appendix F. Gantt Chart and Work Log

The chart shows when each part of the repository was worked on, taken from Git history from {log_start:%d %B %Y} to {log_end:%d %B %Y}. Each tick is a day with commits in that area. The first commit added files to every area, so the first tick is the same for all. The chart records activity, not planned dates. [TEAM: add the planned Gantt chart from your proposal if one is required.] The commit history of each member is in `docs/contributions/`.

{diagram("work-log.png", "Work log by area, from Git history")}

{table(["Area", "First day", "Last day", "Days with commits"], [(k, v[0], v[1], v[2]) for k, v in sorted(log_areas.items())])}

## Appendix G. Repository, Release and Live URL

Repository: https://github.com/Cervantes-AC/CISC-HOUSE-HUB. Live system: https://cervantes-ac.tailea7e18.ts.net. [TEAM: add the v1.0 release link after publishing it.]

## Appendix H. Team Members' Profiles

{table(["Name", "Program", "Role and task"], [("Aaron Clyde C. Cervantes", "BS Information Technology, Software Development", "Leader, Project Manager"), ("Gabriel Francis Araneta", "BS Information Technology, Software Development", "Member, Documentation Lead"), ("John Rio Pinatacan", "BS Information Technology, Software Development", "Member, Frontend Developer")])}
"""

source = HERE / "System_Documentation.md"
source.write_text(TEXT, encoding="utf-8", newline="\n")
target = HERE / "System_Documentation.docx"
subprocess.run(["pandoc", str(source), "-o", str(target), "--resource-path", str(HERE)], check=True)

# ---------------------------------------------------------------- school format (guidelines 9.6)
doc = Document(target)
BLACK = RGBColor(0, 0, 0)


def style_font(style, size, bold=None):
    style.font.name = "Times New Roman"
    style.font.size = Pt(size)
    style.font.color.rgb = BLACK
    if bold is not None:
        style.font.bold = bold
    fonts = style.element.get_or_add_rPr().get_or_add_rFonts()
    for key in list(fonts.attrib):
        del fonts.attrib[key]
    for key in ("w:ascii", "w:hAnsi", "w:cs", "w:eastAsia"):
        fonts.set(qn(key), "Times New Roman")


names = {s.name for s in doc.styles}
for name in ("Normal", "Body Text", "First Paragraph", "Compact", "Image Caption", "Table Caption", "Captioned Figure", "Source Code"):
    if name in names:
        style = doc.styles[name]
        style_font(style, 10 if name in ("Compact", "Source Code") else 12)
        style.paragraph_format.line_spacing = 1.0 if name != "Body Text" and name != "First Paragraph" else 1.5
for level, size in (("Heading 1", 14), ("Heading 2", 12), ("Heading 3", 12)):
    style_font(doc.styles[level], size, True)
    doc.styles[level].paragraph_format.space_before = Pt(12)
    doc.styles[level].paragraph_format.space_after = Pt(6)
front = doc.styles["Front"] if "Front" in names else doc.styles.add_style("Front", 1)
style_font(front, 14, True)
front.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.CENTER
front.paragraph_format.page_break_before = True
front.paragraph_format.space_after = Pt(12)

for t in doc.tables:
    t.style = doc.styles["Table Grid"] if "Table Grid" in names else t.style
    borders = OxmlElement("w:tblBorders")
    for edge in ("top", "left", "bottom", "right", "insideH", "insideV"):
        element = OxmlElement(f"w:{edge}")
        element.set(qn("w:val"), "single")
        element.set(qn("w:sz"), "4")
        borders.append(element)
    t._tbl.tblPr.append(borders)
    for row_number, row in enumerate(t.rows):
        for cell in row.cells:
            for p in cell.paragraphs:
                for r in p.runs:
                    r.font.size = Pt(10)
                    if row_number == 0:
                        r.font.bold = True
    header = t.rows[0]._tr.get_or_add_trPr()
    mark = OxmlElement("w:tblHeader")
    header.append(mark)


def highlight(paragraph):
    """Highlight [TEAM: ...] text, which can span several runs."""
    inside = False
    for r in paragraph.runs:
        if "[TEAM" in r.text:
            inside = True
        if inside:
            r.font.highlight_color = WD_COLOR_INDEX.YELLOW
        if inside and "]" in r.text:
            inside = False


for p in doc.paragraphs:
    highlight(p)
for t in doc.tables:
    for row in t.rows:
        for cell in row.cells:
            for p in cell.paragraphs:
                highlight(p)

# Number chapters, figures and tables by chapter (Figure 4.2, Table 6.1).
chapter, figure, tab = 0, 0, 0
body = doc.element.body
for element in list(body):
    if element.tag == qn("w:p"):
        p = next(x for x in doc.paragraphs if x._p is element)
        if p.style.name == "Heading 1":
            p.paragraph_format.page_break_before = True
            if p.text not in ("References", "Appendices"):
                chapter, figure, tab = chapter + 1, 0, 0
                p.runs[0].text = f"Chapter {chapter}. " + p.runs[0].text
            else:
                chapter = 0
        elif p.style.name == "Image Caption" and chapter:
            figure += 1
            p.runs[0].text = f"Figure {chapter}.{figure}. " + p.runs[0].text
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    elif element.tag == qn("w:tbl") and chapter:
        tab += 1
        first_row = element.find(qn("w:tr"))
        heads = " / ".join("".join(n.text or "" for n in c.iter(qn("w:t"))) for c in first_row.findall(qn("w:tc")))
        caption = doc.add_paragraph(f"Table {chapter}.{tab}. {heads[:90]}")
        caption.style = doc.styles["Table Caption"] if "Table Caption" in names else doc.styles["Normal"]
        highlight(caption)
        element.addprevious(caption._p)


def field(paragraph, code):
    run = paragraph.add_run()
    begin, instr, sep, end = (OxmlElement(n) for n in ("w:fldChar", "w:instrText", "w:fldChar", "w:fldChar"))
    begin.set(qn("w:fldCharType"), "begin")
    instr.set(qn("xml:space"), "preserve")
    instr.text = code
    sep.set(qn("w:fldCharType"), "separate")
    end.set(qn("w:fldCharType"), "end")
    for node in (begin, instr, sep, end):
        run._r.append(node)


# Title page and contents go before the abstract.
first = doc.paragraphs[0]


def before(text="", size=12, bold=False, align=WD_ALIGN_PARAGRAPH.CENTER, space=6):
    p = first.insert_paragraph_before("")
    p.style = doc.styles["Normal"]
    p.alignment = align
    p.paragraph_format.space_after = Pt(space)
    if text:
        r = p.add_run(text)
        r.font.size = Pt(size)
        r.font.bold = bold
    return p


before("CENTRAL MINDANAO UNIVERSITY", 14, True)
before("College of Information Sciences and Computing", space=60)
before("CISC HOUSE HUB", 18, True)
before("A Multi-Platform College House Management System with Rotating-QR and Geofence-Verified Attendance", 14, space=60)
before("System Documentation", 14, True)
before("ITSD 85 Special Topics in Software Development, Final Project", space=60)
for member in ("Aaron Clyde C. Cervantes", "Gabriel Francis Araneta", "John Rio Pinatacan"):
    before(member, space=2)
before("", space=60)
before("Instructor: Rinante M. Buntod")
before("AY 2026-2027, First Semester")
for title, code in (("Table of Contents", 'TOC \\o "1-2" \\h \\z'), ("List of Figures", 'TOC \\h \\z \\t "Image Caption,1"'), ("List of Tables", 'TOC \\h \\z \\t "Table Caption,1"')):
    heading = before(title, 14, True)
    heading.paragraph_format.page_break_before = True
    field(before(align=WD_ALIGN_PARAGRAPH.LEFT), code)


def page_setup(section):
    section.page_width, section.page_height = Mm(210), Mm(297)
    section.left_margin = Inches(1.5)
    section.right_margin = section.top_margin = section.bottom_margin = Inches(1)


def page_number(section, style, restart):
    section.footer.is_linked_to_previous = False
    p = section.footer.paragraphs[0]
    p.text = ""
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    field(p, "PAGE")
    numbering = section._sectPr.find(qn("w:pgNumType"))
    if numbering is None:
        numbering = OxmlElement("w:pgNumType")
        section._sectPr.append(numbering)
    numbering.set(qn("w:fmt"), style)
    if restart:
        numbering.set(qn("w:start"), "1")


# Split into front matter (roman) and body (arabic, from Chapter 1).
chapter_one = next(p for p in doc.paragraphs if p.style.name == "Heading 1")
chapter_one.paragraph_format.page_break_before = False
divider = chapter_one.insert_paragraph_before("")
divider.style = doc.styles["Normal"]
last = doc.sections[-1]
page_setup(last)
split = OxmlElement("w:sectPr")
divider._p.get_or_add_pPr().append(split)
front_section, body_section = doc.sections[0], doc.sections[-1]
page_setup(front_section)
front_section.start_type = WD_SECTION.NEW_PAGE
body_section.start_type = WD_SECTION.NEW_PAGE
page_number(front_section, "lowerRoman", True)
page_number(body_section, "decimal", True)

# Keep pictures inside the text width and height.
for shape in doc.inline_shapes:
    for limit, value in ((Inches(5.7), shape.width), (Inches(7.6), shape.height)):
        value = shape.width if limit == Inches(5.7) else shape.height
        if value > limit:
            ratio = limit / value
            shape.width, shape.height = int(shape.width * ratio), int(shape.height * ratio)

doc.core_properties.title = "CISC House Hub System Documentation"
doc.save(target)
print(f"saved {target.name}: {backend_total} backend tests, {api_count} API operations")
