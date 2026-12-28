# What the site knows, sends and forgets

For Xcellent’s administrator, your lawyer, and whoever connects another tool. *Items in italics are for Xcellent to decide.*

## Who receives what

| Receiver | What it gets | What it never gets | Where |
|---|---|---|---|
| The site’s own server | Enquiries, consent, content | | *Hosting account and country* |
| CRM | The enquiry, after the visitor sends it | Guide conversations | Stand-in today. *Your account and its region* |
| Model provider (OpenRouter) | A question to the guide; approved English text to translate; a voice note or picture the visitor chooses to send | Names, form fields, messages, visitor addresses, files from the form, drafts of others | Providers that say they do not keep the data are requested. *Confirm in your own account* |
| IndexNow (off by default) | Addresses of changed public pages | Everything else | Bing and partners |

Email addresses and phone numbers in a question to the guide are cut out before a model sees it. The panel lists the latest calls.

## How long

| What | Kept | How it goes |
|---|---|---|
| Enquiry | *Choose under People and access.* Undecided means it is kept | Automatically, counted from the last contact |
| A person who asks to be deleted | Gone at once, here and in the CRM | One button on the enquiry |
| Daily copies | 30 days | Automatically. A copy that is brought back forgets the same people again |
| Guide questions, voice notes, pictures | Not stored | The last turns stay in memory for half an hour |
| Visitor addresses (IP) | Not stored | Counted in memory for limits, up to a day |

After a deletion one row without a person stays, so that last year’s numbers do not change.

## Consent

Analytics and marketing are two separate choices. Both are off until the visitor turns them on, and neither is needed to send an enquiry. Every choice is stored with the notice version and the time. Taking analytics back deletes the event and the source of that enquiry.

## Events

Sent only with analytics consent. None of them carries a name, a contact detail or anything the visitor wrote.

| Name | When |
|---|---|
| `page_view` | A page is opened |
| `campaign_visit` | A campaign page is opened |
| `enquiry_started` | The first word is typed into the form |
| `enquiry_submitted` | The server has stored the enquiry. Once per enquiry, whatever is sent again |

```json
{ "at": "2027-01-11T08:20:00.000Z", "name": "enquiry_submitted", "campaign": "XC-TEST", "channel": "linkedin", "service": "S4", "lang": "en" }
```

**Codes.** A campaign has one code, given when it is cloned, such as `XC-TEST`. A link to it may say where it stands: `?utm_source=linkedin`. A code the site does not know is not stored, and a visit without a source is reported as unknown, never guessed.

## To the CRM

One record per enquiry. The external key is `xcellent-web:` and the id of the enquiry. If the answer of the CRM is lost, the site first asks whether the key is there, and only then sends again.

```json
{
  "type": "create",
  "reference": "XC-EXAMPLE", "name": "Invented Person", "email": "invented@example.com", "role": "An investor",
  "pipeline": "investor", "topic": "S4", "message": "An invented question.",
  "market": "", "timing": "", "organisation": "", "phone": "", "callback": false,
  "display_language": "en", "campaign": "XC-TEST", "channel": "linkedin"
}
```

| Field | Suggested place in the CRM |
|---|---|
| external key | A unique field, used for matching |
| `name`, `email`, `phone`, `organisation` | Contact |
| `pipeline` | Pipeline: `investor` or `capital`. Companies seeking capital stay apart |
| `topic` | Service or activity |
| `campaign`, `channel` | Source. Empty when analytics was not allowed |
| stage, first meeting, signed | Written later by the site, after a person has recorded them |

## For other tools

- `GET /api/content`: all approved public content as JSON, with stable ids, addresses, topics, revisions and what has been withdrawn. Read only. No drafts, nothing about visitors.
- `/staff/export.csv`: references, stages and sources. No names. `/staff/example.csv` shows the format with invented rows.
- `/en/insights/feed.xml`, `/llms.txt`, `/sitemap.xml`: the same public content for feed readers, answer engines and search engines.
- Nothing is sent to an advertising or outreach tool. That stays off until Xcellent connects one.
