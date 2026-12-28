# Running the site without us

For Xcellent’s staff and the agency you appoint. Everything here is done in the panel (`/staff/`), without a developer and without a release, unless it says otherwise.

## Everyday work

| You want to | Go to | Who may |
|---|---|---|
| Write or change an article or a page | Pages and articles. Save, look at the preview, send for approval | Editor |
| Approve it | The same page. The writer cannot approve their own text | Approver |
| Publish, or set a time for it | The same page | Publisher |
| Start a campaign | Campaigns, *Clone*. Give it its own code, then the same three steps. It stays out of search engines | Editor, Approver, Publisher |
| Stop offering an activity | What is offered. It leaves every page, translation, feed, map and guide answer at once, and the panel shows the proof | Publisher |
| Answer an enquiry, qualify it, record a meeting | Enquiries | Enquiry reviewer |
| See results, import spend, export CSV | Reports | Reviewer, Agency |
| Add a language, or change words in a translation | Languages | Administrator |
| Switch the guide off, or set what it may cost in a day | Guide | Administrator |
| Decide about search engines, training crawlers and old addresses | Search | Administrator |
| Delete a person who asks for it | Their enquiry, at the bottom right | Enquiry reviewer |

## People

- **People and access** lists everybody, including the agency and us. *Remove access* ends their open sessions in the same moment.
- Everybody uses a second step at sign-in. If a phone is lost, an administrator presses *Reset second step*.
- Removing the last developer account changes nothing on the site. Try it on staging before you need it.

## Copies, and going back

A copy of everything is made every day and kept for 30 days. Under **Copies and recovery**:

- *Open and compare* proves that a copy can be read.
- *Go back to this* returns pages and articles to that day. Newer enquiries are kept, and what was withdrawn stays withdrawn.
- If the panel itself does not open, the four steps for doing it by hand are on the same page. Print them.

Keep a second copy on another disk or in another account (`BACKUP_COPY_DIR`). A copy beside the original does not survive the loss of the server.

## Releasing a new version

This is the one task that needs somebody who can use a terminal.

1. The tests are green (`npm test`), and the change is merged on GitHub.
2. Put it on staging. Look at it, and write down who approved it.
3. In the panel, *Make a copy now*.
4. On the server: `git pull`, then `docker compose -f deploy/compose.yml --env-file deploy/server.env up -d --build`.
5. Open `/health`. It answers `"ok":true` and a new build number.

To go back: `git checkout` the version before, and repeat step 4.

## If something is wrong

| What you see | First step |
|---|---|
| The site does not open | `/health`. No answer: restart the site. Still nothing: go back one version |
| Something is online that must not be | What is offered, or *Withdraw* on the page. Then read the proof |
| Enquiries do not reach the CRM | CRM page. Nothing is lost, and the site keeps trying. After five minutes it shows an alert |
| The guide says something odd | Guide, *Switch off*. The site and the form work without it |
| A stranger may have a password | *Remove access*, then look at the latest changes under Today |

During the 30-day warranty, report a defect with the time, the address and what you expected. *To be agreed in the contract: the contact person, a second person, and how fast each kind of problem is answered.*

## Leaving a provider

| Provider | What you take with you | What you do |
|---|---|---|
| Hosting | The data folder and this code | Start it on another server, move the domain |
| Models (OpenRouter) | Nothing is stored there by the site | Remove the key. The guide goes on with its built-in rules, and existing translations stay |
| CRM | Its own export, and *Enquiry stages as CSV* here | Connect the new one. The key of each enquiry stays the same |
| Us | The code with its history, these pages, the recorded training | Remove our access |
