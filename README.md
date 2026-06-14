# SellPilot Agent Console

## Online URL

https://sellpilot-agent-console.chatapi.fun

## Overview

SellPilot Agent Console is a cross-border ecommerce SKU diagnosis Agent demo for operators, small ecommerce teams, and interview presentation scenarios. It solves the problem of turning scattered SKU metrics, reviews, competitor listings, and order records into a traceable diagnosis flow with evidence, prioritized actions, and a human approval step.

The current version uses synthetic but business-consistent data. It can switch between six vertical ecommerce diagnosis templates, run a complete Agent workflow, show Planner / Tool Use / Trace / Evidence panels, and produce a SKU diagnosis report suitable for HR or technical interview demonstration.

## Features

- SKU diagnosis console with report, trace, and data pages.
- Six workflow templates: SKU diagnosis, traffic drop analysis, conversion optimization, negative review attribution, new product cold-start diagnosis, and ad performance review.
- Agent run center with staged execution events, result package, and human-in-the-loop approval.
- Evidence chain from weekly metrics, negative reviews, competitor listings, and order data.
- FastAPI endpoints for health checks, SKU list, workspace data, and diagnosis results.
- Deterministic offline diagnosis pipeline using LangChain prompt composition boundaries, so the demo can run without third-party model credentials.

## Tech Stack

- Frontend framework: Not used; custom HTML, CSS, and JavaScript.
- Backend framework: FastAPI.
- Database: Not used; CSV demo dataset under `data/`.
- Build tool: Not used.
- Deployment style: Python virtual environment, systemd service, and Nginx reverse proxy on a VPS.

## Local Development

Install dependencies:

```powershell
python -m venv .venv
.\\.venv\\Scripts\\python -m pip install -r requirements.txt
```

Start the local service:

```powershell
.\\.venv\\Scripts\\python -m uvicorn api:app --host 127.0.0.1 --port 8501
```

Local URL:

```text
http://127.0.0.1:8501
```

Run tests:

```powershell
.\\.venv\\Scripts\\python scripts\\run_tests.py
```

## Environment Variables

| Name | Purpose | Required | Example |
|---|---|---|---|
| Not required | Current version does not require runtime secrets | No | Not applicable |

## Deployment

Project slug: `sellpilot-agent-console`

GitHub repo: `https://github.com/bulingbuling688/sellpilot-agent-console`

VPS: `34.81.224.158`

VPS path: `/opt/apps/sellpilot-agent-console`

Runtime: Python virtual environment + systemd service

Build command: `python3 -m venv .venv && .venv/bin/pip install -r requirements.txt`

Start command: `.venv/bin/python -m uvicorn api:app --host 127.0.0.1 --port 18086`

Internal port: `18086`

Public domain: `https://sellpilot-agent-console.chatapi.fun`

Nginx config: `/etc/nginx/sites-available/sellpilot-agent-console.conf`

Cloudflare DNS: `A sellpilot-agent-console -> 34.81.224.158`, proxied

Environment file: Not applicable for the current version

## Directory Structure

```text
data/                 Synthetic ecommerce scenario dataset
scripts/              Data generation, CLI demo, and UI verification scripts
src/sellpilot/        Agent logic, schemas, and business tools
tests/                Unit tests for data shape and diagnosis accuracy
web/                  Static Agent console frontend
api.py                FastAPI production entrypoint
app.py                Legacy Streamlit exploration app
design-qa.md          Design QA notes and screenshots from local checks
```

## Common Commands

Check service status:

```bash
sudo systemctl status sellpilot-agent-console
```

Restart the service:

```bash
sudo systemctl restart sellpilot-agent-console
```

View logs:

```bash
sudo journalctl -u sellpilot-agent-console -n 100 --no-pager
```

Redeploy from GitHub:

```bash
cd /opt/apps/sellpilot-agent-console
git pull
.venv/bin/pip install -r requirements.txt
sudo systemctl restart sellpilot-agent-console
```

## Maintenance Notes

- The demo dataset is synthetic and does not contain real merchant, Amazon, or customer data.
- The current Agent pipeline is deterministic for stable interview demos; external LLM credentials can be added later through environment variables.
- Public traffic flows through Cloudflare, then Nginx, then the local FastAPI service on `127.0.0.1:18086`.
