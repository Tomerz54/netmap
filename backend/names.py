import json
import os

NAMES_FILE = "device_names.json"

def load_names():
    if not os.path.exists(NAMES_FILE):
        return {}
    with open(NAMES_FILE, "r") as f:
        return json.load(f)

def save_name(mac, name):
    names = load_names()
    names[mac] = name
    with open(NAMES_FILE, "w") as f:
        json.dump(names, f, indent=2)

def delete_name(mac):
    names = load_names()
    if mac in names:
        del names[mac]
        with open(NAMES_FILE, "w") as f:
            json.dump(names, f, indent=2)