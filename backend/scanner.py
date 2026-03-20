import nmap
import socket
from scapy.all import ARP, Ether, srp
from manuf import manuf

parser = manuf.MacParser()

IFACE = "\\Device\\NPF_{77A9B479-A67C-473B-9B33-A761EB0B8451}"

DEVICE_RULES = {
    "router":  lambda ports, vendor, hostname: any(p in ports for p in [23, 53, 161]) or
                                                any(k in hostname.lower() for k in ["router", "gateway", "openwrt", "mikrotik", "asus", "tplink", "dlink", "netgear", "fritz"]),
    "switch":  lambda ports, vendor, hostname: 161 in ports and 23 not in ports and len(ports) <= 4,
    "printer": lambda ports, vendor, hostname: 9100 in ports or "print" in hostname.lower(),
    "pc":      lambda ports, vendor, hostname: any(p in ports for p in [135, 445, 3389]) or
                                                any(k in hostname.lower() for k in ["pc", "laptop", "desktop", "macbook", "thinkpad", "htel", "tomer"]) or
                                                any(v in (vendor or "") for v in ["EliteGro"]),
    "server":  lambda ports, vendor, hostname: any(p in ports for p in [3306, 5432, 27017, 548]) and
                                                not any(p in ports for p in [135, 445]),
    "iot": lambda ports, vendor, hostname: any(p in ports for p in [1883, 8008, 1900]) or
                                        any(k in hostname.lower() for k in ["tv", "cast", "nest", "ring", "alexa", "hue", "webos", "chromecast", "lgwebos", "lgtv"]) or
                                        any(v in (vendor or "") for v in ["Raspberry", "Espressif", "LGInnote"]),
    "phone": lambda ports, vendor, hostname: any(p in ports for p in [62078, 5353]) or
                                          any(k in hostname.lower() for k in ["iphone", "ipad", "galaxy", "android", "phone", "mobile", "s23", "s22", "a34", "a54", "pixel", "redmi", "xiaomi", "huawei", "oneplus"]) or
                                          any(v in (vendor or "") for v in ["Apple", "Samsung", "Xiaomi", "OnePlus", "LGInnote"]),}

def classify(ports, vendor, hostname):
    hostname = hostname or ""
    for device_type, rule in DEVICE_RULES.items():
        if rule(ports, vendor, hostname):
            return device_type
    return "unknown"

def get_hostname(ip):
    try:
        return socket.gethostbyaddr(ip)[0]
    except:
        return None

def scan_network(network="192.168.1.0/24"):
    import ipaddress
    import subprocess
    import threading

    print(f"[*] Scanning network: {network}")
    devices = []
    found_ips = set()

    # Layer 1 — ARP scan (fastest, finds most devices)
    print("[*] Layer 1: ARP scan...")
    arp = ARP(pdst=network)
    ether = Ether(dst="ff:ff:ff:ff:ff:ff")
    packet = ether / arp
    result = srp(packet, iface=IFACE, timeout=10, retry=3, verbose=False)[0]
    for sent, received in result:
        found_ips.add((received.psrc, received.hwsrc))
    print(f"    ARP found {len(found_ips)} devices")

    # Layer 2 — Ping sweep (catches devices that block ARP)
    print("[*] Layer 2: Ping sweep...")
    ping_ips = set()
    lock = threading.Lock()

    def ping(ip):
        res = subprocess.run(
            ["ping", "-n", "1", "-w", "500", str(ip)],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL
        )
        if res.returncode == 0:
            with lock:
                ping_ips.add(str(ip))

    threads = []
    for ip in ipaddress.IPv4Network(network, strict=False).hosts():
        t = threading.Thread(target=ping, args=(str(ip),))
        t.start()
        threads.append(t)
    for t in threads:
        t.join()

    print(f"    Ping found {len(ping_ips)} devices")

    # Merge ARP and ping results
    arp_ips = {ip for ip, mac in found_ips}
    for ip in ping_ips:
        if ip not in arp_ips:
            found_ips.add((ip, "00:00:00:00:00:00"))

    print(f"[*] Total unique devices: {len(found_ips)}")

    # Layer 3 — Port scan + classify each device
    nm = nmap.PortScanner()
    for ip, mac in found_ips:
        vendor = parser.get_manuf(mac) if mac != "00:00:00:00:00:00" else "Unknown"
        hostname = get_hostname(ip)

        print(f"[*] Scanning {ip} ({mac}) - {vendor or 'Unknown'}...")

        nm.scan(ip, arguments="-T4 --top-ports 100")
        open_ports = []
        if ip in nm.all_hosts():
            for proto in nm[ip].all_protocols():
                for port, data in nm[ip][proto].items():
                    if data["state"] == "open":
                        open_ports.append(port)

        device_type = classify(open_ports, vendor, hostname)

        devices.append({
            "ip": ip,
            "mac": mac,
            "vendor": vendor or "Unknown",
            "hostname": hostname or ip,
            "ports": open_ports,
            "type": device_type,
        })
        print(f"    -> {device_type.upper()} | ports: {open_ports} | vendor: {vendor}")

    print(f"[*] Scan complete. {len(devices)} devices found.")
    return devices