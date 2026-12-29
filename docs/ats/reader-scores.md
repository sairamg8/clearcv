# What independent readers get from every look

Measured 2026-12-29 with [tools/ats-readers](../../tools/ats-readers/write.mjs): three invented people (three, two and six jobs), each
look as PDF and Word, read by Poppler (three modes), pdfminer, pypdf, pdfplumber and python-docx. A field counts only in its own job or
section: company, title, place, both dates, every bullet, school, degree, skills, certificates, contacts. Percent of all fields.

These are text readers that parsers are built on, not the career sites. What the sites did: [live-portal-results.md](live-portal-results.md).

| Look | PDF, average | Word | Weakest single reading |
|---|---|---|---|
| ats-professional | 100.0 | 100.0 | 100.0 |
| grove | 99.6 | 100.0 | 97.5 |
| timeline | 99.6 | 100.0 | 97.5 |
| copy-standard | 99.0 | 100.0 | 91.5 |
| copy-workday | 99.0 | 100.0 | 91.5 |
| executive | 99.0 | 100.0 | 92.5 |
| crimson | 98.7 | 100.0 | 87.5 |
| academic | 98.6 | 100.0 | 89.4 |
| banded | 98.6 | 100.0 | 89.4 |
| banner | 98.6 | 100.0 | 89.4 |
| bookend | 98.6 | 100.0 | 89.4 |
| broadsheet | 98.6 | 100.0 | 89.4 |
| classic | 98.6 | 100.0 | 89.4 |
| gridline | 98.6 | 100.0 | 89.4 |
| keel | 98.6 | 100.0 | 89.4 |
| keystone | 98.6 | 100.0 | 89.4 |
| linen | 98.6 | 100.0 | 89.4 |
| midnight | 98.6 | 100.0 | 89.4 |
| minimal | 98.6 | 100.0 | 89.4 |
| modern | 98.6 | 100.0 | 89.4 |
| nordic | 98.6 | 100.0 | 89.4 |
| registry | 98.6 | 100.0 | 89.4 |
| chronicle | 98.4 | 100.0 | 87.5 |
| ledger | 98.4 | 100.0 | 87.5 |
| harbor | 98.3 | 100.0 | 87.0 |
| sunrise | 98.3 | 100.0 | 87.0 |
| inkwell | 97.6 | 100.0 | 80.9 |
| compact | 97.5 | 100.0 | 80.9 |
| lectern | 96.0 | 100.0 | 68.1 |
| sidebar | 83.8 | 100.0 | 41.3 |

- **ATS Professional** reads whole everywhere since its dates stand beside the title and it has no page line (SWEEP-06).
- Any look gets the first by Design → Dates → "Beside the title". Measured with it: Classic, Academic and Timeline 100, Modern 99.9.
- The application copies keep the dates at the right margin, the layout the live trials proved. Change it only with a new live trial.
- **Sidebar** averages over 80, but readers that go line by line mix its two columns (41 at worst). Its layout "Single" prints Classic's page.
- **Lectern**: pdfminer puts its centred titles after a short section (66 to 89).
