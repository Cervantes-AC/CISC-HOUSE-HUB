"""Builds Defense_Slides.pptx, following the segments and timing in guidelines section 11."""
from pathlib import Path

from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.util import Inches, Pt

HERE = Path(__file__).parent
DOCS = HERE.parent
GREEN, GOLD, INK = RGBColor(0x0F, 0x2A, 0x1D), RGBColor(0xF2, 0xB7, 0x05), RGBColor(0x14, 0x1A, 0x16)

deck = Presentation()
deck.slide_width, deck.slide_height = Inches(13.333), Inches(7.5)


def slide(title, bullets=(), picture=None, notes=""):
    s = deck.slides.add_slide(deck.slide_layouts[5])
    heading = s.shapes.title
    heading.left, heading.top, heading.width, heading.height = Inches(0.6), Inches(0.35), Inches(12.1), Inches(1.0)
    heading.text = title
    p = heading.text_frame.paragraphs[0]
    p.alignment = 1
    p.font.size, p.font.bold, p.font.color.rgb = Pt(32), True, GREEN
    bar = s.shapes.add_shape(1, Inches(0.6), Inches(1.35), Inches(1.4), Inches(0.08))
    bar.fill.solid()
    bar.fill.fore_color.rgb = GOLD
    bar.line.fill.background()
    if bullets:
        width = Inches(5.9) if picture else Inches(12.1)
        frame = s.shapes.add_textbox(Inches(0.6), Inches(1.7), width, Inches(5.2)).text_frame
        frame.word_wrap = True
        for i, text in enumerate(bullets):
            line = frame.paragraphs[0] if i == 0 else frame.add_paragraph()
            line.text = "•  " + text
            line.font.size, line.font.color.rgb = Pt(21), INK
            line.space_after = Pt(12)
    if picture:
        path = DOCS / picture
        shape = s.shapes.add_picture(str(path), Inches(6.8) if bullets else Inches(1.2), Inches(1.7))
        limit_w, limit_h = Inches(5.9 if bullets else 10.9), Inches(5.4)
        ratio = min(limit_w / shape.width, limit_h / shape.height)
        shape.width, shape.height = int(shape.width * ratio), int(shape.height * ratio)
    s.notes_slide.notes_text_frame.text = notes


slide("CISC House Hub", ["A house management system with rotating-QR and geofence-verified attendance",
      "Aaron Clyde C. Cervantes, Gabriel Francis Araneta, John Rio Pinatacan",
      "ITSD 85 Final Project. Instructor: Rinante M. Buntod"], notes="Introduction, 2 minutes in total with the next two slides.")
slide("The problem", ["A signature sheet can be signed for someone else",
      "A printed QR code can be photographed and forwarded",
      "Separate files make house points hard to check", "[TEAM: add the evidence from your users]"],
      notes="Speaker: ______")
slide("Users and objectives", ["Administrators, house officers, faculty, students",
      "Keep membership and transfer history", "Verify attendance on the server",
      "Compute standings from an auditable ledger", "Enforce roles on every client"], notes="Speaker: ______")
slide("Architecture", picture="diagrams/architecture.png", notes="Architecture and design, 2 minutes. Speaker: ______")
slide("Data and security", ["Constraints: one open house assignment, one attendance per event",
      "Audit rows cannot be changed; users cannot be deleted", "Session cookie on web; scoped tokens in the apps",
      "Rate limits, validation, server-side policies"], "CISC House Hub ER Diagram.png", notes="Speaker: ______")
slide("Live demonstration", ["Sign in as each role on the public address", "Create an event and show the venue QR",
      "Check in from a phone", "Show a refused action for the wrong role", "Open /api/docs"],
      "screenshots/web/admin/01-dashboard.png",
      notes="5 minutes. Use https://cervantes-ac.tailea7e18.ts.net, not localhost. Prepare accounts beforehand and keep a backup video.")
slide("Technology integration", ["HMAC-SHA256 code that rotates every 10 to 300 seconds",
      "Accepted only inside the geofence with acceptable GPS accuracy",
      "Logged: result, reason, distance, accuracy, response time, user",
      "Fallback: manual attendance with a required reason", "[TEAM: field trial accuracy and response time]"],
      "screenshots/mobile/09-officer-qr-code.png", notes="3 minutes. Show an accepted attempt, a refused one and its log. Speaker: ______")
slide("DevOps demonstration", ["Pull request: lint and tests", "Merge to main: build, migrate, health check",
      "/api/health shows the new commit ID"], "diagrams/deployment.png", notes="2 minutes. Merge a small, harmless change. Speaker: ______")
slide("Evaluation results", ["Backend: 319 tests passed, 93.2% line coverage (2 December 2026)",
      "Web 94, desktop 74 and mobile 20 tests passed", "[TEAM: SUS score with n]",
      "[TEAM: ISO/IEC 25010 means with n]", "[TEAM: key user feedback]"], notes="1 minute. Update the numbers if the code changes.")
slide("Limitations and next steps", ["A falsified location with a relayed code could pass",
      "No push notifications or live updates", "Incomplete replies seen on the emulator: cause not known",
      "Next: field trial, user testing, real-device checks"])
slide("Questions", ["Thank you"])

deck.save(HERE / "Defense_Slides.pptx")
print("slides:", len(deck.slides.__iter__.__self__._sldIdLst))
