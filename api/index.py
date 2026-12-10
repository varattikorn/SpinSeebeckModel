# api/index.py
import os
import sys

# เพิ่มโฟลเดอร์ backend เข้า path เพื่อให้ import physics_engine ใน server.py ทำงานได้บน Vercel
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "backend"))

from server import app