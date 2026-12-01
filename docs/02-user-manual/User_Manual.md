---
title: "CISC House Hub User Manual"
subtitle: "ITSD 85 Final Project"
author: "Aaron Clyde C. Cervantes, Gabriel Francis Araneta, John Rio Pinatacan"
---

> **Draft.** The screenshots come from a local copy with sample data. Before submission, replace them with screenshots from the deployed system, as the project guidelines require.

# 1. Introduction

CISC House Hub manages the college's three houses: Java, Python and Perl. It keeps student records, house membership, events, attendance, points, announcements and reports. It has three apps that share the same data:

| App | For |
|---|---|
| Web | Everyone |
| Mobile | Students and house officers |
| Desktop | Administrators |

# 2. Getting started

## 2.1 Open the system

Open <https://cervantes-ac.tailea7e18.ts.net> in a current version of Chrome, Edge, Firefox or Safari. Times are shown in Philippine time.

![Landing page](../screenshots/web/public/01-landing.png){width=6in}

## 2.2 Create an account

1. Select **Create account**.
2. Enter your full name, email address and a password of at least 8 characters with a letter and a number.
3. Confirm the password, accept the privacy notice and terms, and select **Create account**.
4. Wait for an administrator to approve the account. You cannot sign in before approval.

![Create an account](../screenshots/web/public/03-register.png){width=6in}

## 2.3 Sign in and sign out

1. Select **Sign in**.
2. Enter your email address and password.
3. To leave, select **Sign out** at the bottom of the menu. Do this on shared computers.

![Sign in](../screenshots/web/public/02-login.png){width=6in}

## 2.4 Reset a password

1. On the sign-in screen, select **Forgot password?**
2. Enter your email address and select **Send reset link**.
3. Open the link in the email and choose a new password.

Email delivery works only after the server's mail settings are configured. If no email arrives, ask an administrator.

# 3. Student guide

## 3.1 Dashboard

The dashboard shows the house standings, the event happening now, upcoming events, recent points and announcements.

![Student dashboard](../screenshots/web/student/01-dashboard.png){width=6in}

## 3.2 Check in to an event with the mobile app

1. Open the app and sign in with your student account.
2. Select **Check in**.
3. Allow the camera and location when asked.
4. Point the camera at the QR code shown at the venue.
5. Wait for the confirmation.

If the camera cannot scan, choose the event under **Can't scan? Enter the 6-digit code**, type the code shown under the QR, and select **Check in**. The code changes often, so type the current one.

![Mobile home](../screenshots/mobile/02-student-home.png){width=2.4in}
![Mobile check-in](../screenshots/mobile/06-student-check-in.png){width=2.4in}

## 3.3 Check in with the web app

1. Select **Check In**, or open the venue QR link with your phone camera.
2. Choose the event.
3. Enter the code, or keep the code already filled in by the link.
4. Select **Share my location**, then **Check in**.

![Web check-in](../screenshots/web/student/04-check-in.png){width=6in}

## 3.4 Events, standings and notifications

- **Events** lists upcoming events.
- **Rankings** shows the points of each house.
- **Announcements** shows notices for everyone and for your house.
- **Notifications** shows your own notices. Select **Mark read** after reading one.
- Profile: change your name and your password. A password change signs you out on your other devices. On the web it is in the menu, on mobile and desktop it is under More or Profile.
- On mobile, More shows My attendance (the events you checked in to) and House points (every award and deduction for your house).

![Events](../screenshots/web/student/02-events.png){width=6in}

# 4. House officer guide

An officer manages activity for one house.

## 4.1 Create and run an event

1. Select **Events**, then **New event**.
2. Enter the title, venue, start and end time, and the participating houses, including your own.
3. For QR check-in, enter the venue latitude and longitude and the allowed radius in metres.
4. Save. The event starts as a **draft**.
5. Change its status to **Scheduled** when it is ready, and to **Ongoing** when it starts.

![Officer events](../screenshots/web/house-officer/03-events.png){width=6in}

## 4.2 Show the check-in code

- **Web:** select **Venue QR** on the event. Keep the window open; the code refreshes by itself.
- **Mobile:** select **Show QR**, then choose the event.

Show the code only at the venue.

![Officer QR code on mobile](../screenshots/mobile/09-officer-qr-code.png){width=2.4in}

## 4.3 Record attendance by hand

Use this only when a student cannot check in.

1. Select **Attendance** and choose the event.
2. Select **Record attendance**.
3. Choose the student and enter the reason. The reason is saved in the audit log.

To remove a wrong record, select **Correct** beside it and give a reason.

## 4.4 Points, announcements and reports

- **Points:** select **Award points**. Choose your house, an event or a point rule as the source, the points and a remark. A wrong award is **voided**, never deleted.
- **Announcements:** select **New announcement**, save the draft, then **Publish**.
- **Reports:** view membership and attendance for your house.
- Mobile: open More. Manage events creates, edits, schedules, starts, completes or cancels an event for your house. Attendance lists who checked in and lets you record or remove a student with a reason. Award points awards, deducts or voids points. Announcements writes, publishes and archives. House roster lists your members. The app asks you to confirm before it cancels or completes an event, publishes or archives an announcement, or signs you out. Reports are not on mobile.

![Officer points](../screenshots/web/house-officer/05-points.png){width=6in}

# 5. Faculty guide

Faculty accounts use the web app. They can view students, houses, events, rankings, announcements and reports. They do not manage records.

# 6. Administrator guide

## 6.1 Approve and manage accounts

1. Select **User Accounts**.
2. For a pending account, select **Approve** or reject it with a reason.
3. A student also needs a linked student record and a house before checking in. In the web app, open **Manage** for the account to link the record.
4. **Suspend** blocks an account and signs it out. **Reactivate** restores access. Accounts are never deleted.

![User accounts](../screenshots/web/admin/12-users.png){width=6in}

## 6.2 Students and houses

- **Students:** add, edit or deactivate records. Use **Assign house** or **Transfer** to change a student's house. Earlier assignments are kept.
- **Houses:** edit house details. A house with members, an officer, events, points or announcements cannot be deleted.

![Students](../screenshots/web/admin/02-students.png){width=6in}

## 6.3 Events

Follow section 4.1. An event with attendance, check-in attempts or points cannot be deleted. Cancel it instead.

## 6.4 Reports and audit log

- **Reports:** choose filters for membership or attendance. An attendance report covers at most 365 days.
- **Audit Logs:** see who changed what and when. Entries cannot be edited.

![Reports](../screenshots/web/admin/10-reports.png){width=6in}

![Audit log](../screenshots/web/admin/11-audit-logs.png){width=6in}

## 6.5 Desktop app

1. Open the desktop app and sign in with an administrator account.
2. Check that the sign-in screen shows **API connected**.
3. Use the menu for points, students, houses, house assignments, events, attendance, announcements, reports, audit logs and user accounts.

The desktop app opens on a dashboard with the house standings and live events. It has a notification inbox, a profile page, and a QR image of the check-in code beside the text code. In Users you can link a student record to an account.

![Desktop sign-in](../screenshots/desktop/01-login.png){width=6in}

![Desktop events](../screenshots/desktop/07-events.png){width=6in}

# 7. Troubleshooting and FAQ

| What you see | What to do |
|---|---|
| I cannot sign in after registering | The account is waiting for approval. |
| "Too many sign-in attempts" | Wait one minute, then try again. |
| "Code expired" | Scan or type the code showing now. |
| "Code not recognised" | Use the code for this event. Check that the web and mobile apps use the same server. |
| "Too far from the venue" | Move closer to the venue and try again. |
| "GPS not accurate enough" | Go near a window or outside, wait a few seconds, and try again. |
| "Your house is not taking part" | The event is not open to your house. |
| "Check-in is not open" | The event is not scheduled or ongoing, or the check-in time has not started or has ended. |
| "Already checked in" | Nothing more is needed. |
| "Check-in not confirmed" | Try again. If you are already checked in, the app says so. |
| The phone camera app cannot open the link | The QR was made on a `localhost` address. Open the web app at its network or public address, or scan inside the mobile app. |
| "Cannot reach the server" | Check your connection and the server address on the mobile sign-in screen. |

# 8. Contact and support

For account approval, house assignment and corrections, contact a house administrator. For technical problems, contact the project team: Aaron Clyde C. Cervantes (Leader), Gabriel Francis Araneta and John Rio Pinatacan. Emails: s.cervantes.aaronclyde@cmu.edu.ph, s.araneta.gabrielfrancis@cmu.edu.ph and s.pinatacan.johnrio@cmu.edu.ph.
