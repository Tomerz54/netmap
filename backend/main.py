from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from scanner import scan_network
from names import load_names, save_name, delete_name
from database import init_db, SessionLocal, ScanRecord, DeviceRecord
from pydantic import BaseModel
import json
import os
from datetime import datetime

from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

init_db()

if os.path.exists("static"):
    app.mount("/assets", StaticFiles(directory="static/assets"), name="assets")
    app.mount("/icons", StaticFiles(directory="static/icons"), name="icons")

@app.get("/")
def serve_frontend():
    return FileResponse("static/index.html")


CACHE_FILE = "scan_cache.json"

def load_cache():
    if not os.path.exists(CACHE_FILE):
        return None
    with open(CACHE_FILE, "r") as f:
        return json.load(f)

def save_cache(data):
    with open(CACHE_FILE, "w") as f:
        json.dump(data, f, indent=2)

def check_new_devices(devices):
    db = SessionLocal()
    new_devices = []
    try:
        for device in devices:
            existing = db.query(DeviceRecord).filter_by(mac=device["mac"]).first()
            if not existing:
                new_devices.append(device)
    finally:
        db.close()
    return new_devices

def save_to_db(subnet, devices):
    db = SessionLocal()
    try:
        scan = ScanRecord(
            subnet=subnet,
            device_count=len(devices),
            devices=devices,
            scanned_at=datetime.now()
        )
        db.add(scan)
        for device in devices:
            existing = db.query(DeviceRecord).filter_by(mac=device["mac"]).first()
            if existing:
                existing.last_seen = datetime.now()
                existing.ip = device["ip"]
                existing.hostname = device["hostname"]
                existing.device_type = device["type"]
            else:
                new_device = DeviceRecord(
                    mac=device["mac"],
                    ip=device["ip"],
                    hostname=device["hostname"],
                    vendor=device["vendor"],
                    device_type=device["type"],
                )
                db.add(new_device)
        db.commit()
    finally:
        db.close()

class NameUpdate(BaseModel):
    mac: str
    name: str

@app.get("/api/health")
def health():
    return {"status": "ok"}

@app.get("/api/cache")
def get_cache():
    cache = load_cache()
    if not cache:
        return {"empty": True}
    return cache

@app.get("/api/scan")
def run_scan():
    subnet = "192.168.1.0/24"
    devices = scan_network(subnet)
    names = load_names()
    for device in devices:
        if device["mac"] in names:
            device["custom_name"] = names[device["mac"]]

    new_devices = check_new_devices(devices)

    result = {
        "subnet": subnet,
        "devices": devices,
        "scanned_at": datetime.now().isoformat(),
        "new_devices": new_devices,
    }
    save_cache(result)
    save_to_db(subnet, devices)
    return result

@app.get("/api/history")
def get_history():
    db = SessionLocal()
    try:
        scans = db.query(ScanRecord).order_by(ScanRecord.scanned_at.desc()).limit(20).all()
        return [
            {
                "id": s.id,
                "scanned_at": s.scanned_at.isoformat(),
                "subnet": s.subnet,
                "device_count": s.device_count,
            }
            for s in scans
        ]
    finally:
        db.close()

@app.get("/api/history/{scan_id}")
def get_scan(scan_id: int):
    db = SessionLocal()
    try:
        scan = db.query(ScanRecord).filter_by(id=scan_id).first()
        if not scan:
            return {"error": "Scan not found"}
        return {
            "id": scan.id,
            "scanned_at": scan.scanned_at.isoformat(),
            "subnet": scan.subnet,
            "device_count": scan.device_count,
            "devices": scan.devices,
        }
    finally:
        db.close()

@app.get("/api/devices/history")
def get_device_history():
    db = SessionLocal()
    try:
        devices = db.query(DeviceRecord).order_by(DeviceRecord.last_seen.desc()).all()
        return [
            {
                "mac": d.mac,
                "ip": d.ip,
                "hostname": d.hostname,
                "vendor": d.vendor,
                "type": d.device_type,
                "first_seen": d.first_seen.isoformat(),
                "last_seen": d.last_seen.isoformat(),
            }
            for d in devices
        ]
    finally:
        db.close()

@app.get("/api/names")
def get_names():
    return load_names()

@app.post("/api/names")
def update_name(update: NameUpdate):
    save_name(update.mac, update.name)
    return {"status": "saved", "mac": update.mac, "name": update.name}

@app.delete("/api/names/{mac}")
def remove_name(mac: str):
    mac = mac.replace("-", ":")
    delete_name(mac)
    return {"status": "deleted"}