from sqlalchemy import create_engine, Column, Integer, String, DateTime, JSON
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker
from datetime import datetime

DATABASE_URL = "sqlite:///./netmap.db"

engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(bind=engine)
Base = declarative_base()

class ScanRecord(Base):
    __tablename__ = "scans"
    id = Column(Integer, primary_key=True, index=True)
    scanned_at = Column(DateTime, default=datetime.now)
    subnet = Column(String)
    device_count = Column(Integer)
    devices = Column(JSON)

class DeviceRecord(Base):
    __tablename__ = "devices"
    id = Column(Integer, primary_key=True, index=True)
    first_seen = Column(DateTime, default=datetime.now)
    last_seen = Column(DateTime, default=datetime.now)
    mac = Column(String, unique=True, index=True)
    ip = Column(String)
    hostname = Column(String)
    vendor = Column(String)
    device_type = Column(String)

def init_db():
    Base.metadata.create_all(bind=engine)