# Relay — Autonomous Incident Response

Relay is an agentic operations dashboard for coordinating a multi-step incident response. A Planner creates the response sequence, a Monitor investigates service signals, an Operator applies guarded mitigation steps, and a Verifier confirms recovery.

## Run locally

```powershell
cd relay-agent
npm start
```

Open `http://127.0.0.1:4173`.

## GitHub Pages deployment

Relay is configured for browser-only GitHub Pages hosting. Push the project to a GitHub repository on the `main` branch, then:

1. Open **Settings** → **Pages**.
2. Set **Source** to **GitHub Actions**.
3. The included `.github/workflows/pages.yml` workflow will build and publish the site.

The demo state runs entirely in the browser, so no API key or backend service is required.
