# NetMap — Network Topology Mapper

A full-stack network scanner that discovers devices on your LAN and displays them as an interactive visual map.

## Features
- ARP + ping sweep device discovery
- Device classification (router, switch, PC, phone, IoT, printer)
- Interactive visual map with Cytoscape.js
- Custom device naming
- Scan history with SQLite
- New device alerts
- Cached results for instant loading

## Tech Stack
- **Backend**: Python, FastAPI, Scapy, Nmap, SQLAlchemy
- **Frontend**: React, Cytoscape.js, Axios

## Setup

### Backend
```bash
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```

## Requirements
- Python 3.10+
- Nmap installed on OS
- Npcap installed (Windows only)
- Node.js 22+

## Usage
1. Run backend and frontend in separate terminals
2. Open http://localhost:5173
3. Click "Rescan network"
4. Hover or click devices to see details