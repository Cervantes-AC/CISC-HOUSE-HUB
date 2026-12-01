---
title: "CISC House Hub: User Acceptance Testing and Field Trial Kit"
---

Use this kit with at least **five target users**. Record only what people really answer and what really happens. Invented results count as academic dishonesty (project guidelines, section 13).

# 1. Consent form

**Study:** User acceptance testing of CISC House Hub, ITSD 85 Final Project.

**Team:** Aaron Clyde C. Cervantes, Gabriel Francis Araneta, John Rio Pinatacan.

- You will try some tasks in the system and answer two short questionnaires. It takes about 20 minutes.
- Taking part is voluntary. You may stop at any time without giving a reason.
- Your answers are stored under a code such as R1. Your name is kept only on this signed form, apart from your answers.
- Location is used only when you test check-in. The system saves your distance from the venue and the location accuracy, not your coordinates.
- The forms and data are handled under the Data Privacy Act of 2012 (Republic Act No. 10173).
- Delete the signed forms and raw notes on: ____________ (date).
- To ask a question or withdraw your data, contact: ____________.

I have read this and agree to take part.

Name: ______________________   Signature: ______________________   Date: ____________

If you are under 18, a parent or guardian also signs: ______________________

# 2. Test tasks

Use sample data only. Mark each task **Pass**, **Fail** or **Pass with help**.

| # | Role | Task | Result | Notes |
|---|---|---|---|---|
| 1 | Student | Sign in | | |
| 2 | Student | Find your house's rank and points | | |
| 3 | Student | Check in with the venue QR using your phone | | |
| 4 | Student | Check in with the 6-digit code | | |
| 5 | Student | Read the latest announcement | | |
| 6 | Officer | Create an event for your house | | |
| 7 | Officer | Show the check-in QR | | |
| 8 | Officer | Record one attendance by hand | | |
| 9 | Officer | Award points to your house | | |
| 10 | Admin | Approve a new account and assign a house | | |
| 11 | Admin | Run an attendance report | | |

# 3. System Usability Scale

Answer from **1 (strongly disagree)** to **5 (strongly agree)**. Enter answers in `sus_responses.csv`. The scale is by Brooke (1996).

1. I think that I would like to use this system frequently.
2. I found the system unnecessarily complex.
3. I thought the system was easy to use.
4. I think that I would need the support of a technical person to be able to use this system.
5. I found the various functions in this system were well integrated.
6. I thought there was too much inconsistency in this system.
7. I would imagine that most people would learn to use this system very quickly.
8. I found the system very cumbersome to use.
9. I felt very confident using the system.
10. I needed to learn a lot of things before I could get going with this system.

# 4. ISO/IEC 25010 questionnaire

Answer from **1 (strongly disagree)** to **5 (strongly agree)**. Enter answers in `iso25010_responses.csv` using the code beside each item.

| Code | Statement |
|---|---|
| functional_1 | The system has the functions I need for my tasks. |
| functional_2 | The results it shows are correct. |
| functional_3 | Its functions help me finish my tasks. |
| performance_1 | Pages and screens load quickly. |
| performance_2 | It responds quickly after I do something. |
| performance_3 | It stays responsive while I use it. |
| usability_1 | I can tell what each screen is for. |
| usability_2 | It is easy to learn. |
| usability_3 | Its messages help me fix mistakes. |
| reliability_1 | It works without unexpected errors. |
| reliability_2 | It recovers well when something goes wrong, such as a weak connection. |
| reliability_3 | I can depend on it when I need it. |
| security_1 | Only the right people seem able to see or change records. |
| security_2 | I understand what information it collects about me. |
| security_3 | I feel my account and information are protected. |

# 5. Check-in field trial

Do this at a real venue with real phones. For each attempt, first decide whether it **should** be accepted, then record what the system did. Enter rows in `field_trial.csv`. Response times are in the `attendance_attempts` table (see `export_attempts.sql`).

| Condition | Should accept | Suggested trials |
|---|---|---|
| Inside the geofence, current code | yes | 20 |
| Outside the geofence | no | 10 |
| Expired code | no | 10 |
| Second attempt by the same student | no | 5 |
| Poor GPS accuracy | no | 5 |

Also write down: venue, geofence radius, phone models, date and weather.

# 6. Scoring

```bash
python score.py sus sus_responses.csv
python score.py iso iso25010_responses.csv
python score.py trial field_trial.csv
```
