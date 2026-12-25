# DesignProof: design notes

**Purpose.** BASIXERA TECH shares design work with clients, who comment, ask for changes, and approve or reject each version. Everything stays on one record.

**Decisions**
- The review page is the centre of the product: the design is large, with versions, feedback and the decision beside it.
- Each version has its own status. Uploading a version starts a new review; earlier versions keep their files, feedback and decision.
- Only clients request changes and decide. Only the team uploads, and marks requests as addressed. A client may reopen a request.
- A client account sees a project only when it is given access. Everything else answers "not found". One rule (`projectScope`) covers all queries and files.
- Files are kept in PostgreSQL and sent only through an authorised route, so there are no public file links. `STORAGE_LIMIT_MB` protects the database.
- Notifications are shown inside the app. There is no email.

**Look.** Built on the free Efferd dashboard from 21st.dev: near-black, neutral, thin borders, so artwork carries the colour. Green, amber and red are kept for approved, changes requested and rejected.
