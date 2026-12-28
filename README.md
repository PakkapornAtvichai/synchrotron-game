# First Bend to Closed Orbit · Light Lab

เกมฟิสิกส์จำลองเพื่อการเรียนรู้ เรื่องการเลี้ยวลำอิเล็กตรอนด้วย bending magnet (Module 1)
A simulation-based educational game about steering an electron beam with bending magnets.

## รันในเครื่อง / Run locally

ใช้ Node.js 22.12 ขึ้นไป

```bash
npm ci
npm run dev      # เล่นในเครื่อง
npm test         # ตรวจว่ากติกาและฟิสิกส์ยังถูกต้อง
npm run build    # สร้างไฟล์เว็บไว้ใน dist/
```

ทุกครั้งที่ push ขึ้น branch `main` GitHub จะทดสอบ สร้าง และอัปเดตเว็บให้เอง
