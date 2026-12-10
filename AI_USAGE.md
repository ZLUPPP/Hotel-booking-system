# AI tool usage

The team used ChatGPT and OpenAI Codex as assistants during development and report preparation. AI assistance did not replace the team's responsibility to understand and verify the submitted work.

| Work area | How AI was used | What was checked or changed |
| --- | --- | --- |
| Requirements and project analysis | Helped organize the aim, measurable objectives, competitor comparison, SWOT, and diagram descriptions from the project brief and repository. | The team reviewed the wording against the implemented features and the assignment criteria; competitor statements are limited to public product scope. |
| Guest profile and account security | Helped reason through profile persistence, password change, and password reset flows. | Compared the UI, API, and database migration; password-reset email in production requires SMTP configuration. |
| Languages and currency | Helped with translation and KZT/USD display changes. | Reviewed the shared language setting and exchange-rate fallback against the code and frontend verification. |
| Tests and integration | Helped investigate test failures and interpret test output. | The report records the test commands and outcomes; the team should be able to explain the tested cases and reproduce them. |
| Documentation | Helped draft repository guidance and diagram text. | Confirmed entity names, keys, relationships, seed data, and file paths against the current source before publishing. |

No production password, API key, or private deployment credential belongs in this repository. Local values are kept in the ignored .env file; .env.example contains placeholders only. Payment processing is simulated and is not described as a live payment integration.
