import { useEffect, useRef, useState } from 'react'
import axios from 'axios'
import cytoscape from 'cytoscape'
import './App.css'

const TYPE_COLORS = {
  router:  '#7F77DD',
  switch:  '#1D9E75',
  server:  '#BA7517',
  pc:      '#378ADD',
  phone:   '#D4537E',
  iot:     '#639922',
  printer: '#D85A30',
  unknown: '#6b7a99',
}

const TYPE_LABELS = {
  router: 'Router', switch: 'Switch', server: 'Server',
  pc: 'PC', phone: 'Phone', iot: 'IoT',
  printer: 'Printer', unknown: 'Unknown'
}

const TYPE_ICONS = {
  router:  '/icons/router.png',
  switch:  '/icons/switch.png',
  server:  '/icons/server.png',
  pc:      '/icons/pc.png',
  phone:   '/icons/phone.png',
  iot:     '/icons/iot.png',
  printer: '/icons/printer.png',
  unknown: '/icons/unknown.png',
}

function timeAgo(isoString) {
  const diff = Math.floor((Date.now() - new Date(isoString)) / 1000)
  if (diff < 60) return `${diff}s ago`
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`
  return `${Math.floor(diff / 86400)}d ago`
}

export default function App() {
  const cyRef = useRef(null)
  const cyInstance = useRef(null)
  const [devices, setDevices] = useState([])
  const [loading, setLoading] = useState(false)
  const [tooltip, setTooltip] = useState(null)
  const [subnet, setSubnet] = useState('')
  const [editing, setEditing] = useState(null)
  const [editValue, setEditValue] = useState('')
  const [customNames, setCustomNames] = useState({})
  const [scannedAt, setScannedAt] = useState(null)
  const [fromCache, setFromCache] = useState(false)
  const [tick, setTick] = useState(0)
  const [history, setHistory] = useState([])
  const [showHistory, setShowHistory] = useState(false)
  const [newDevices, setNewDevices] = useState([])

  useEffect(() => {
    const interval = setInterval(() => setTick(t => t + 1), 30000)
    return () => clearInterval(interval)
  }, [])

  useEffect(() => {
    axios.get('http://localhost:8000/api/names')
      .then(res => setCustomNames(res.data))
      .catch(() => {})

    axios.get('http://localhost:8000/api/cache')
      .then(res => {
        if (!res.data.empty) {
          setDevices(res.data.devices)
          setSubnet(res.data.subnet)
          setScannedAt(res.data.scanned_at)
          setFromCache(true)
        }
      })
      .catch(() => {})
  }, [])

  const scan = async () => {
    setLoading(true)
    setTooltip(null)
    setFromCache(false)
    setNewDevices([])
    try {
      const res = await axios.get('http://localhost:8000/api/scan')
      setDevices(res.data.devices)
      setSubnet(res.data.subnet)
      setScannedAt(res.data.scanned_at)
      if (res.data.new_devices && res.data.new_devices.length > 0) {
        setNewDevices(res.data.new_devices)
      }
    } catch (e) {
      alert('Could not reach the backend. Make sure uvicorn is running.')
    }
    setLoading(false)
  }

  const loadHistory = async () => {
    const res = await axios.get('http://localhost:8000/api/devices/history')
    setHistory(res.data)
    setShowHistory(true)
  }

  const saveName = async () => {
    if (!editing) return
    await axios.post('http://localhost:8000/api/names', {
      mac: editing.mac,
      name: editValue
    })
    setCustomNames(prev => ({ ...prev, [editing.mac]: editValue }))
    setEditing(null)
    setEditValue('')
  }

  const deleteName = async (mac) => {
    await axios.delete(`http://localhost:8000/api/names/${mac}`)
    setCustomNames(prev => {
      const updated = { ...prev }
      delete updated[mac]
      return updated
    })
    setEditing(null)
  }

  useEffect(() => {
    if (!devices.length || !cyRef.current) return
    if (cyInstance.current) cyInstance.current.destroy()

    const root = devices.find(d => d.type === 'router') || devices[0]

    const nodes = devices.map(d => ({
      data: {
        id: d.ip,
        label: customNames[d.mac] || d.custom_name || (d.hostname !== d.ip ? d.hostname.split('.')[0] : d.ip),
        type: d.type,
        color: TYPE_COLORS[d.type] || TYPE_COLORS.unknown,
        icon: TYPE_ICONS[d.type] || TYPE_ICONS.unknown,
        device: d,
      }
    }))

    const edges = devices
      .filter(d => d.ip !== root.ip)
      .map(d => ({
        data: { source: root.ip, target: d.ip }
      }))

    cyInstance.current = cytoscape({
      container: cyRef.current,
      elements: { nodes, edges },
      style: [
        {
          selector: 'node',
          style: {
            'background-color': 'data(color)',
            'background-image': 'data(icon)',
            'background-fit': 'contain',
            'background-clip': 'none',
            'background-image-opacity': 1,
            'background-width': '55%',
            'background-height': '55%',
            'label': 'data(label)',
            'color': '#f0f4ff',
            'font-size': '11px',
            'font-family': 'DM Sans, sans-serif',
            'text-valign': 'bottom',
            'text-margin-y': '8px',
            'text-background-color': '#0a0e1a',
            'text-background-opacity': 0.7,
            'text-background-padding': '3px',
            'text-background-shape': 'roundrectangle',
            'width': 52,
            'height': 52,
            'border-width': 2,
            'border-color': 'data(color)',
            'border-opacity': 0.7,
          }
        },
        {
          selector: 'node[type="router"]',
          style: { width: 68, height: 68, 'border-width': 3 }
        },
        {
          selector: 'edge',
          style: {
            'width': 1.5,
            'line-color': 'rgba(255,255,255,0.08)',
            'curve-style': 'bezier',
          }
        },
        {
          selector: 'node:selected',
          style: {
            'border-width': 3,
            'border-color': '#00e5a0',
            'border-opacity': 1,
          }
        }
      ],
      layout: {
        name: 'cose',
        padding: 80,
        nodeRepulsion: 18000,
        idealEdgeLength: 200,
        nodeOverlap: 40,
        animate: true,
        animationDuration: 600,
        fit: true,
      },
      backgroundColor: '#111827',
    })

    cyInstance.current.on('tap', 'node', e => {
      const node = e.target
      const pos = e.renderedPosition
      const device = node.data('device')
      setTooltip({ device, x: pos.x, y: pos.y })
    })

    cyInstance.current.on('tap', e => {
      if (e.target === cyInstance.current) {
        setTooltip(null)
      }
    })

  }, [devices, customNames])

  const typeCounts = devices.reduce((acc, d) => {
    acc[d.type] = (acc[d.type] || 0) + 1
    return acc
  }, {})

  return (
    <>
      <div className="header">
        <div>
          <h1>NETMAP</h1>
          <p>
            {subnet ? `${subnet} — ${devices.length} devices` : 'Network topology mapper'}
            {scannedAt && (
              <span style={{marginLeft: '10px', color: fromCache ? '#fbbf24' : '#00e5a0'}}>
                {fromCache ? '● cached' : '● live'} · {timeAgo(scannedAt)}
              </span>
            )}
          </p>
        </div>
        <div style={{display: 'flex', gap: '8px', marginLeft: 'auto'}}>
          <button
            onClick={loadHistory}
            style={{
              background: 'transparent',
              border: '1px solid rgba(255,255,255,0.13)',
              color: '#6b7a99',
              fontFamily: 'Space Mono',
              fontSize: '11px',
              padding: '8px 16px',
              borderRadius: '8px',
              cursor: 'pointer',
            }}
          >
            History
          </button>
          <button className="scan-btn" onClick={scan} disabled={loading}>
            {loading ? 'Scanning...' : 'Rescan network'}
          </button>
        </div>
      </div>

      {newDevices.length > 0 && (
        <div style={{
          margin: '12px 24px 0',
          background: 'rgba(248,113,113,0.08)',
          border: '1px solid rgba(248,113,113,0.35)',
          borderRadius: '10px',
          padding: '12px 16px',
        }}>
          <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px'}}>
            <span style={{fontFamily: 'Space Mono', fontSize: '12px', color: '#f87171'}}>
              ⚠ {newDevices.length} new device{newDevices.length > 1 ? 's' : ''} detected
            </span>
            <button
              onClick={() => setNewDevices([])}
              style={{background: 'transparent', border: 'none', color: '#6b7a99', cursor: 'pointer', fontSize: '16px'}}
            >×</button>
          </div>
          {newDevices.map(d => (
            <div key={d.mac} style={{
              display: 'flex', alignItems: 'center', gap: '10px',
              padding: '8px 10px',
              background: 'rgba(248,113,113,0.05)',
              borderRadius: '6px',
              marginBottom: '4px',
            }}>
              <div style={{width: '8px', height: '8px', borderRadius: '50%', background: '#f87171', flexShrink: 0}} />
              <div style={{flex: 1}}>
                <span style={{fontSize: '13px', color: '#f0f4ff', fontWeight: 500}}>
                  {d.hostname || d.ip}
                </span>
                <span style={{fontSize: '11px', color: '#6b7a99', marginLeft: '10px'}}>
                  {d.ip} — {d.mac} — {d.vendor || 'Unknown vendor'}
                </span>
              </div>
              <span style={{
                fontSize: '10px', fontFamily: 'Space Mono',
                background: 'rgba(248,113,113,0.15)',
                color: '#f87171',
                padding: '2px 8px', borderRadius: '4px',
              }}>
                NEW
              </span>
            </div>
          ))}
        </div>
      )}

      <div className="stats">
        <div className="stat">
          <div className="stat-val" style={{color:'#00e5a0'}}>{devices.length}</div>
          <div className="stat-lbl">Total</div>
        </div>
        {Object.entries(typeCounts).map(([type, count]) => (
          <div className="stat" key={type}>
            <div className="stat-val" style={{color: TYPE_COLORS[type]}}>{count}</div>
            <div className="stat-lbl">{TYPE_LABELS[type] || type}</div>
          </div>
        ))}
      </div>

      <div className="legend">
        {Object.entries(TYPE_LABELS).map(([type, label]) => (
          <div className="legend-item" key={type}>
            <div className="legend-dot" style={{background: TYPE_COLORS[type]}} />
            {label}
          </div>
        ))}
      </div>

      <div className="map-wrap">
        {loading && (
          <div className="loading">
            <div className="spinner" />
            <span>Scanning your network... this takes ~60 seconds</span>
          </div>
        )}
        {!loading && !devices.length && (
          <div className="loading">
            <span style={{color: '#6b7a99', fontSize: '13px'}}>No scan data yet — hit Rescan network to start</span>
          </div>
        )}
        <div id="cy" ref={cyRef} />

        {tooltip && (
          <div className="tooltip" style={{
            left: tooltip.x + 16,
            top: tooltip.y + 16,
          }}>
            <h3>{customNames[tooltip.device.mac] || tooltip.device.custom_name || tooltip.device.hostname}</h3>
            <p>IP: <span>{tooltip.device.ip}</span></p>
            <p>MAC: <span>{tooltip.device.mac}</span></p>
            <p>Vendor: <span>{tooltip.device.vendor}</span></p>
            <p>Ports: <span>{tooltip.device.ports.length ? tooltip.device.ports.join(', ') : 'none detected'}</span></p>
            <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '8px'}}>
              <div className="badge" style={{
                background: TYPE_COLORS[tooltip.device.type] + '22',
                color: TYPE_COLORS[tooltip.device.type],
              }}>
                {TYPE_LABELS[tooltip.device.type]}
              </div>
              <button
                onClick={() => {
                  setEditing(tooltip.device)
                  setEditValue(customNames[tooltip.device.mac] || tooltip.device.custom_name || '')
                  setTooltip(null)
                }}
                style={{
                  background: 'transparent',
                  border: '1px solid rgba(255,255,255,0.13)',
                  borderRadius: '6px',
                  color: '#6b7a99',
                  fontSize: '11px',
                  fontFamily: 'Space Mono',
                  padding: '4px 10px',
                  cursor: 'pointer',
                }}
              >
                Rename
              </button>
            </div>
          </div>
        )}
      </div>

      <div style={{margin: '0 24px 24px'}}>
        <h2 style={{fontFamily: 'Space Mono', fontSize: '12px', color: '#6b7a99', marginBottom: '12px', letterSpacing: '0.05em'}}>
          DEVICE LIST
        </h2>
        <div style={{display: 'flex', flexDirection: 'column', gap: '8px'}}>
          {devices.map(d => (
            <div key={d.ip} style={{
              display: 'flex', alignItems: 'center', gap: '12px',
              background: '#111827',
              border: newDevices.find(n => n.mac === d.mac)
                ? '1px solid rgba(248,113,113,0.4)'
                : '1px solid rgba(255,255,255,0.07)',
              borderRadius: '10px',
              padding: '10px 14px',
            }}>
              <div style={{
                width: '10px', height: '10px', borderRadius: '2px',
                background: TYPE_COLORS[d.type] || TYPE_COLORS.unknown,
                flexShrink: 0,
              }} />
              <div style={{flex: 1, minWidth: 0}}>
                <div style={{fontSize: '13px', fontWeight: 500, color: '#f0f4ff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'}}>
                  {customNames[d.mac] || d.custom_name || d.hostname}
                  {newDevices.find(n => n.mac === d.mac) && (
                    <span style={{
                      marginLeft: '8px', fontSize: '10px',
                      fontFamily: 'Space Mono',
                      background: 'rgba(248,113,113,0.15)',
                      color: '#f87171',
                      padding: '1px 6px', borderRadius: '3px',
                    }}>NEW</span>
                  )}
                </div>
                <div style={{fontSize: '11px', color: '#6b7a99', marginTop: '2px'}}>
                  {d.ip} — {TYPE_LABELS[d.type] || d.type}
                </div>
              </div>
              <button
                onClick={() => {
                  setEditing(d)
                  setEditValue(customNames[d.mac] || d.custom_name || '')
                }}
                style={{
                  background: 'transparent',
                  border: '1px solid rgba(255,255,255,0.13)',
                  borderRadius: '6px',
                  color: '#6b7a99',
                  fontSize: '11px',
                  fontFamily: 'Space Mono',
                  padding: '5px 12px',
                  cursor: 'pointer',
                  flexShrink: 0,
                }}
                onMouseEnter={e => { e.target.style.color = '#f0f4ff'; e.target.style.borderColor = 'rgba(255,255,255,0.3)' }}
                onMouseLeave={e => { e.target.style.color = '#6b7a99'; e.target.style.borderColor = 'rgba(255,255,255,0.13)' }}
              >
                Rename
              </button>
            </div>
          ))}
        </div>
      </div>

      {showHistory && (
        <div style={{
          position: 'fixed', inset: 0,
          background: 'rgba(0,0,0,0.7)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          zIndex: 100,
        }}>
          <div style={{
            background: '#111827',
            border: '1px solid rgba(255,255,255,0.13)',
            borderRadius: '12px',
            padding: '24px',
            width: '560px',
            maxHeight: '80vh',
            overflowY: 'auto',
          }}>
            <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px'}}>
              <h3 style={{fontFamily: 'Space Mono', fontSize: '13px'}}>Device history</h3>
              <button onClick={() => setShowHistory(false)} style={{
                background: 'transparent', border: 'none',
                color: '#6b7a99', cursor: 'pointer', fontSize: '18px',
              }}>×</button>
            </div>
            <div style={{display: 'flex', flexDirection: 'column', gap: '8px'}}>
              {history.map(d => (
                <div key={d.mac} style={{
                  background: '#1a2235',
                  border: '1px solid rgba(255,255,255,0.07)',
                  borderRadius: '8px',
                  padding: '10px 14px',
                }}>
                  <div style={{display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px'}}>
                    <div style={{
                      width: '8px', height: '8px', borderRadius: '2px',
                      background: TYPE_COLORS[d.type] || TYPE_COLORS.unknown,
                      flexShrink: 0,
                    }} />
                    <span style={{fontSize: '13px', fontWeight: 500, color: '#f0f4ff'}}>
                      {customNames[d.mac] || d.hostname}
                    </span>
                    <span style={{
                      marginLeft: 'auto',
                      fontSize: '10px', fontFamily: 'Space Mono',
                      background: (TYPE_COLORS[d.type] || TYPE_COLORS.unknown) + '22',
                      color: TYPE_COLORS[d.type] || TYPE_COLORS.unknown,
                      padding: '2px 8px', borderRadius: '4px',
                    }}>
                      {TYPE_LABELS[d.type] || d.type}
                    </span>
                  </div>
                  <div style={{fontSize: '11px', color: '#6b7a99', display: 'flex', gap: '16px', marginLeft: '16px', flexWrap: 'wrap'}}>
                    <span>{d.ip}</span>
                    <span>First seen: {new Date(d.first_seen).toLocaleString()}</span>
                    <span>Last seen: {new Date(d.last_seen).toLocaleString()}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {editing && (
        <div style={{
          position: 'fixed', inset: 0,
          background: 'rgba(0,0,0,0.6)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          zIndex: 100,
        }}>
          <div style={{
            background: '#111827',
            border: '1px solid rgba(255,255,255,0.13)',
            borderRadius: '12px',
            padding: '24px',
            width: '340px',
          }}>
            <h3 style={{fontFamily: 'Space Mono', fontSize: '13px', marginBottom: '6px'}}>
              Rename device
            </h3>
            <p style={{fontSize: '12px', color: '#6b7a99', marginBottom: '16px'}}>
              {editing.hostname} — {editing.ip}
            </p>
            <input
              type="text"
              value={editValue}
              onChange={e => setEditValue(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && saveName()}
              placeholder="Enter friendly name..."
              style={{
                width: '100%',
                background: '#1a2235',
                border: '1px solid rgba(255,255,255,0.13)',
                borderRadius: '8px',
                padding: '10px 12px',
                color: '#f0f4ff',
                fontSize: '13px',
                outline: 'none',
                marginBottom: '12px',
              }}
              autoFocus
            />
            <div style={{display: 'flex', gap: '8px'}}>
              <button onClick={saveName} style={{
                flex: 1, padding: '9px',
                background: 'rgba(0,229,160,0.1)',
                border: '1px solid rgba(0,229,160,0.4)',
                borderRadius: '8px', color: '#00e5a0',
                fontFamily: 'Space Mono', fontSize: '11px',
                cursor: 'pointer',
              }}>Save</button>
              <button onClick={() => deleteName(editing.mac)} style={{
                padding: '9px 14px',
                background: 'rgba(248,113,113,0.1)',
                border: '1px solid rgba(248,113,113,0.3)',
                borderRadius: '8px', color: '#f87171',
                fontFamily: 'Space Mono', fontSize: '11px',
                cursor: 'pointer',
              }}>Reset</button>
              <button onClick={() => setEditing(null)} style={{
                padding: '9px 14px',
                background: 'transparent',
                border: '1px solid rgba(255,255,255,0.13)',
                borderRadius: '8px', color: '#6b7a99',
                fontFamily: 'Space Mono', fontSize: '11px',
                cursor: 'pointer',
              }}>Cancel</button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}