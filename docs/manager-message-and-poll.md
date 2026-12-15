# Manager message and customer poll

Two owner-facing blocks on the home page, both written in the dashboard and
shown to customers with no deploy.

## The manager's message

A short word from the owner, in the shop's voice, with his name and the date the
words last changed.

- Written in **لوحة التحكم → الإعدادات → رسالة من المدير**: the text in Arabic and
  English, the name to show under it, and a switch that shows or hides it.
- The home page shows it above the featured dishes, in a quote card. Arabic page
  reads the Arabic text, English page the English one; if only one language is
  written, both pages show that one.
- The date under it is the day the words last changed, not the day any setting
  was saved: editing the poll alone leaves it alone.
- Switching it off hides it on the next load of the page. Nothing is deleted.

## The customer poll

One question, a few options, one vote per signed-in account, and a live tally in
the dashboard.

- Written in the same place: the question in both languages, two to six options,
  and a switch that shows or hides it.
- A signed-out visitor sees the question and the options; pressing one asks for
  an account first, exactly like saving a dish or leaving a review. The vote
  needs an account, so it is one vote per account and it cannot be repeated.
- A customer can change their answer; the count still holds one answer per
  account.
- **استفتاء جديد** starts a new poll: a new id, a clean count, and the old votes
  stay saved under the old id where nothing counts them.
- The tally under the editor updates with every vote, live.

## Where the data lives

Both live on the public `storeSettings/site` document, next to the rest of the
shop settings:

```
storeSettings/site
  settings.managerMessage = { active, text: { ar, en }, author: { ar, en }, date: 'YYYY-MM-DD' }
  settings.poll           = { active, id, question: { ar, en }, options: [{ id, text: { ar, en } }] }
```

A vote is one field on the voter's own document:

```
users/{uid}.pollVotes = { '<poll id>': '<option id>' }
```

One account owns one document, so it holds one answer per poll. That is what
makes "one vote per signed-in account" true by construction, and it is why this
feature needed **no new Firestore rule**: `users/{uid}` is already writable by
its owner, and readable by the owner of the shop, which is also where the tally
reads every account from.

The dashboard writes only the two fields above (`settings.managerMessage` and
`settings.poll`), never the whole settings map, so saving the message or the
poll cannot blank the shop's phone number or opening hours.

## Reading side

`js/core/manager-notes.js` holds the rules with no DOM and no Firestore in it, so
they are unit-tested in `tests/unit/manager-notes.test.js`: when a note or poll is
shown, what a vote looks like, and how the tally counts. `js/ui/manager-notes.js`
paints the home page, and `admin/js/modules/manager-notes.js` is the dashboard
side.
