# Security: what was tested, what was found, what is left

For Xcellent’s administrator and for anybody who reviews this work. Tested on 29 December 2026 on copies of the site with invented data. No live client account was touched.

**Result: no open finding rated high or critical.** Everything found was fixed, and each fix has an automatic test (`npm test`). This was our own test. An independent one is still advisable before the real launch.

## Found and fixed

| Rated | What was wrong | Now |
|---|---|---|
| Critical | In demo mode behind a web server, a stranger could sign in as administrator with one click | Demo mode on a public address does not start without a preview password. The one-click door exists only behind it |
| High | Without demo mode, eight invented staff accounts with one shared password were created | None are created. A real site starts with one administrator |
| High | The second step at sign-in was optional | Outside demo mode nobody gets past it. A code works once |
| High | Behind a web server all visitors counted as one, so one of them could lock out everybody | Each visitor is counted alone. A made-up address in the request is ignored |
| Medium | A support role could switch on the demo’s “break it on purpose” controls on a real site | They do not exist outside demo mode |
| Medium | Paid model calls had no daily ceiling | Calls and dollars per day are limited. After that the guide uses its built-in rules |
| Low | The panel accepted a form that did not say which site it came from | Refused |

## Tried without success

Database injection; scripts in articles, titles, enquiries, addresses and search codes; reading files outside the public folder; redirects to other sites; forged requests from another site; one role using the rights of another; signing in with a removed account; changing the preview cookie; finding the model key in pages, logs, exports or errors; text made to slow the guide down; oversized and unfinished requests; drafts or withdrawn content through the API, feed, translation or guide.

## How it is protected

- **Sign-in:** passwords stored with scrypt, a second step, 8-hour sessions that end at once when access is removed, ten tries in fifteen minutes.
- **Rights:** checked on the server for every page and every action. A writer cannot approve their own text.
- **Browser:** a strict content policy without inline scripts, Trusted Types, https only, no framing by other sites. The copy on GitHub Pages carries the same policy inside each page. That host cannot forbid framing, and there is nothing to sign in to there.
- **Limits:** per visitor and for everybody together, on every form, the guide, voice, pictures and translation.
- **Secrets:** in one file only the site’s user can read, or in the server’s settings. Never in the code, a page or a log.
- **Refuses to start** with an unsafe setting, and says which one.
- **Dependencies:** no packages from npm. What needs updates is Node, the web server and the operating system. GitHub proposes the first two every week.

## Not covered yet

- The real server, its firewall and its accounts. They do not exist yet.
- A test by somebody outside our team.
- The real CRM connection. Today there is a stand-in.
- Node 22 gets security updates until April 2027. Move to Node 24 before the real launch.
