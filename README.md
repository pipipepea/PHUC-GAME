# ✨ NEON JUMPER 3D — WEBGL PBR PARKOUR EDITION

**Neon Jumper 3D** là tựa game **nhào lộn & parkour không gian 3 chiều thực (Three.js WebGL PBR)** với góc nhìn camera chéo 3/4 chân thực, đổ bóng thời gian thực, vật liệu phản chiếu kim loại/kính và 4 khu vực parkour đô thị.

---

## 🌆 4 Khu Vực Parkour 3D (Real-Time PBR)

1. **🏙️ Stage 1 — Skyline Towers:** Leo ban công, dàn quạt điều hòa quay & giàn giáo giữa các tòa nhà chọc trời có cửa sổ sáng đèn.
2. **🚗 Stage 2 — Highway Overpass:** Nhảy chuyền qua các chiếc ô tô 3D (khung xe, kính lái bóng, 4 bánh, đèn pha/đèn hậu) trên cầu vượt.
3. **🚢 Stage 3 — Cargo Port & Rail:** Nhảy giữa các thùng container thép dập gân (`40FT`) với khóa góc kim loại bên dưới cần cẩu cảng biển.
4. **🤸 Stage 4 — Cyber Parkour:** Đấu trường parkour kiến trúc bê tông trắng/đỏ/cyan ban đêm.

---

## 🌌 Chiều Sâu 3D Trực Quan & Đa Phong Cách

- **Góc Camera 3/4 3D + Nút Đổi Góc Nhìn (`🎥` / `C`):** Chuyển đổi tức thì giữa góc nhìn chéo **3/4 Dynamic 3D** và **Cao Toàn Cảnh 3D**, đi kèm **bóng đổ mềm** trên bệ và **3 thanh ray màu** (`GẦN • GIỮA • SÂU`) ở hai bên tường.
- **Tia sáng hạ cánh & Viền phát sáng:** Bệ cùng làn đáp phát sáng viền trắng rõ nét; tia sáng chiếu thẳng từ chân nhân vật xuống vòng tròn mục tiêu trên bệ.
- **🌌 Nhảy Chiều Sâu 3D (`W`/`S`, `↑`/`↓`, nút `▲ SÂU` / `▼ GẦN`):** Nhảy tiến lùi giữa 3 làn chiều sâu `GẦN • GIỮA • SÂU`.
- **🌀 Corkscrew Air-Dash (`Space`/`Shift`/Nhấn đúp/Nút `🌀 DASH`):** Xoay người lướt ngang kèm vòng sáng.
- **⚡ Wall-Flip & 💥 Meteor Slam (`E`/`Q`/Nút `💥 SLAM`):** Đạp tường bật chéo hoặc dậm thiên thạch tạo sóng chấn động.

---

## 🛠️ Khởi Chạy

```bash
git clone https://github.com/pipipepea/PHUC-GAME.git
cd PHUC-GAME
python -m http.server 8000
```

Mở trình duyệt tại `http://localhost:8000`.
