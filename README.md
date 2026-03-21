# NetMap — Network Topology Mapper

A full-stack network scanner that discovers all devices on your local network and displays them as an interactive visual map.

![NetMap](https://img.shields.io/badge/Python-3.10+-blue) ![NetMap](https://img.shields.io/badge/React-18-61DAFB) ![NetMap](https://img.shields.io/badge/License-MIT-green)

## What it does
- Discovers all devices on your LAN using ARP + ping sweep
- Classifies each device (router, PC, phone, IoT, printer, etc.)
- Displays an interactive visual network map
- Shows device details — IP, MAC, vendor, open ports
- Tracks scan history and alerts you when new devices join
- Custom device naming that persists across scans
- Caches last scan for instant loading

## Screenshots
> Run it yourself to see your own network map!

## Requirements
- Windows, Mac, or Linux
- Python 3.10+
- Node.js 22+
- [Nmap](https://nmap.org/download.html) installed on your OS
- [Npcap](https://npcap.com) installed (Windows only)

## Installation

### 1 — Clone the repo
```bash
git clone https://github.com/YOUR_USERNAME/netmap.git
cd netmap
```

### 2 — Backend setup
```bash
cd backend
python -m venv venv

# Windows
venv\Scripts\activate

# Mac/Linux
source venv/bin/activate

pip install -r requirements.txt
```

### 3 — Frontend setup
```bash
cd ../frontend
npm install
```

## Running the app
```bash
cd frontend
npm run build
cp -r dist ../backend/static
cp -r public/icons ../backend/static/icons

cd ../backend
venv\Scripts\activate
uvicorn main:app --host 0.0.0.0 --port 8000
```

Then open http://localhost:8000
```

Click **Rescan network** and watch your network map appear!

## Important notes
- Run the backend terminal as **Administrator** (Windows) for ARP scanning to work
- Each user who installs this will see **their own network** — no data is ever sent anywhere
- Your scan history and device names are stored locally in `backend/netmap.db`

## Tech stack
| Layer | Technology |
|---|---|
| Network scanning | Python, Scapy, Nmap |
| Device classification | python-nmap, manuf |
| REST API | FastAPI, Uvicorn |
| Database | SQLite, SQLAlchemy |
| Frontend | React, Vite |
| Network graph | Cytoscape.js |

## License
MIT — free to use, modify, and distribute.