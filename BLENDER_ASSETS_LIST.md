# Blender 4.5 Asset Production List — Bangladeshi Village 3D Miniature Models

This document lists **every architectural structure, open-frame prop, and delicate botanical tree** across all 3 diorama models (**Left: Homestead Gardening**, **Middle: Ideal Home**, **Right: NGO Courtyard Meeting**) that should be built in **Blender 4.5** instead of AI Image-to-3D (Hunyuan3D).

> **Why Blender for these?**
> Open frames (Cow Shed, Veranda, Macha, Water Tower), straight corrugated tin walls, readable banner zones, and thin-frond palms/bamboo warp or seal shut in Image-to-3D AI. Organic items (people, cows, chickens, broadleaf trees, haystacks, sack towers) are handled separately via our Nano Banana 3 + Google Colab (`Hunyuan3D-2.1`) pipeline.

---

## 1. Global Technical & Export Specs (Required for Every `.glb`)

| Setting | Requirement |
| :--- | :--- |
| **Scene Scale** | `1.0 unit = 1.0 ft = 304.8 mm` *(Left & Right dioramas are `1:20` scale; Middle diorama is `1:40` scale)* |
| **Acrylic Box Ceiling** | Left/Right box = `2.0 × 1.5 × 1.0 ft` · Middle box = `3.0 × 2.0 × 1.0 ft` — **keep all heights strictly below `0.90 ft`** so nothing clips the glass lid |
| **Origin & Orientation** | Export **Y-up** (glTF default), centered horizontally (`X = 0, Z = 0`), bottom resting cleanly at **`Y = 0`** (`Z = 0` in Blender) |
| **Export Format** | Binary **`.glb`** (glTF 2.0) placed in `src/assets/` |
| **Texture & Mesh Compression** | Embedded **WebP textures (`EXT_texture_webp`, Q84, 1024px–2048px)** + **`KHR_mesh_quantization`**. **ZERO Draco and ZERO Meshopt** (must run 100% offline in single-file HTML without WASM decoders) |
| **PBR Maps** | `Principled BSDF` → Base Color (sRGB), Normal, Roughness, Metallic (for tin/steel), and **Cycles-baked Ambient Occlusion (`aoMap`)** in crevices/under eaves for museum-diorama depth |
| **Target File Size** | `250 KB – 1.2 MB` per `.glb` (matching `tiner-ghor-middle.glb` at `1.4 MB`) |
| **3D Printability** | Manifold solid thickness on corrugated tin walls/roofs (`>= 1.5 mm` equivalent in print scale; avoid zero-thickness single-sided planes where possible) |

---

## 2. Priority 1 — Hero Buildings & Open-Frame Structures (Highest Realism Impact)

### 1. `cow-shed-middle.glb` — Cow Shed (*Goyal Ghor*)
- **Used In:** Middle Model (`middleIdealHome.js`, `1:40` scale)
- **Target Dimensions:** Width `0.56 ft` (`171 mm`) × Depth `0.36 ft` (`110 mm`) · Front height `0.245 ft` (`75 mm`), Back height `0.20 ft` (`61 mm`)
- **Must-Have Details:**
  - Raised earthen/mud plinth (`0.024 ft` thick) with subtle worn straw & damp edge staining.
  - 4 sturdy weathered bamboo/timber corner posts + roof rafters with visible jute-rope lashings.
  - Sloped weathered corrugated tin roof (slightly rusted edges, zinc patina, subtle nail heads).
  - **CRITICAL:** Interior MUST remain **100% open & hollow** on the front and sides — our 2 realistic Deshi cows (`cow1`, `cow2`) stand inside it and the calf stands at the front step!
  - Built-in cast-concrete feed manger (*Chari*, `0.36 × 0.08 ft`) along the back wall filled with golden straw + round cement water trough (*Nanda*, `Ø 0.096 ft`) on the right side.

### 2. `veranda-house-right.glb` — Tin-Shed House Facade & Shaded Veranda
- **Used In:** Right Model (`rightNgoMeeting.js`, `1:20` scale)
- **Target Dimensions:** Width `1.30 ft` (`396 mm`) × Total Depth `0.36 ft` (`110 mm` = `0.20 ft` house body + `0.16 ft` open front veranda) · Wall height `0.31 ft` (`94 mm`)
- **Must-Have Details:**
  - Authentic rural Bangladeshi corrugated tin siding & pitched tin roof matching the visual quality of `tiner-ghor-middle.glb` (weathered zinc panels, subtle rust seams, dark timber window/door frame with wooden shutter slats).
  - Raised mud-plaster veranda platform (`~0.056 ft` high) with smooth hand-plastered clay edge and carved front entry step.
  - Open wooden/bamboo veranda posts supporting the sloped veranda eaves.
  - **CRITICAL:** Keep the **front top veranda beam clean & unobstructed** (Three.js mounts the readable `0.96 × 0.086 ft` iDE cloth banner there) and keep the veranda floor open so `mora`, `kula`, lantern, and sacks sit cleanly on it.

### 3. `poultry-coop-middle.glb` — Elevated Poultry Coop (*Murgi Ghor*)
- **Used In:** Middle Model (`middleIdealHome.js`, `1:40` scale)
- **Target Dimensions:** Cabin `0.19 × 0.14 × 0.095 ft` (`58 × 43 × 29 mm`) elevated on `0.048 ft` (`15 mm`) timber/bamboo stilts
- **Must-Have Details:**
  - Slatted split-bamboo walls + tiny open chicken door (`0.046 × 0.056 ft`) + miniature cleated wooden ramp ladder going down to the ground.
  - Sloped weathered corrugated tin roof with slight overhang.
  - Subtle wire-mesh ventilation strip along the upper side + small terracotta water/feed bowl nearby (optional).

### 4. `sanitary-toilet-middle.glb` — Improved Sanitary Toilet
- **Used In:** Middle Model (`middleIdealHome.js`, `1:40` scale)
- **Target Dimensions:** Cabin `0.22 × 0.22 × 0.27 ft` (`67 × 67 × 82 mm`) on a `0.28 × 0.295 × 0.026 ft` concrete floor slab
- **Must-Have Details:**
  - Corrugated tin walls on all 4 sides + sloped corrugated tin roof with overhang.
  - Weathered wooden front door (`0.11 × 0.22 ft`) with metal hinge straps, latch bolt, and wooden frame.
  - Rear white/grey PVC ventilation pipe rising `+0.10 ft` above the roof with vent cap + rear round concrete septic ring cover (`Ø 0.132 ft`) behind the cabin.

### 5. `kecho-sar-shed-left.glb` — Kecho Sar Vermicompost Shed & Concrete Rings
- **Used In:** Left Model (`leftGardening.js`, `1:20` scale)
- **Target Dimensions:** Shed footprint `0.41 × 0.72 ft` (`125 × 219 mm`) · Front posts `0.45 ft` (`137 mm`), Back posts `0.37 ft` (`113 mm`)
- **Must-Have Details:**
  - 4 natural segmented bamboo corner posts with realistic jute-rope lashings at the roof joints + bamboo purlins.
  - Sloped weathered corrugated tin roof sheltering the space underneath.
  - Open space underneath (or integrated 2 cast-concrete vermicompost rings with rough concrete texture & rich dark organic compost heaps inside — note: keep rings clean & grounded at `Y = 0`).

---

## 3. Priority 2 — Structural, Water & Garden Frameworks

### 6. `water-tank-tower-middle.glb` — Elevated Blue Water Tank & Steel Frame Tower
- **Used In:** Middle Model (`middleIdealHome.js`, `1:40` scale)
- **Target Dimensions:** Concrete base pad `0.35 × 0.35 ft` · Steel platform at `Y = 0.45 ft` (`137 mm`) · Blue cylindrical tank `Ø 0.208 × 0.245 ft` · **Total height `~0.72 ft` (`219 mm`)**
- **Must-Have Details:**
  - Tapered blue-painted structural angle-iron steel frame (`footSpread 0.135 ft → topSpread 0.105 ft`) with concrete footings, bolted base plates, X-bracing, steel deck, safety rim, and front maintenance ladder.
  - Ribbed rotational-molded blue plastic water tank (Gazi/RFL style) with top manhole lid, inlet/outlet PVC fittings & downpipe.
  - Compact borewell collar + small pump housing + red gate-valve wheel tucked neatly beneath the tower.

### 7. `bamboo-macha-left.glb` — Homestead Bamboo Trellis (*Macha*) with Hanging Bottle Gourds (*Lau*)
- **Used In:** Left Model (`leftGardening.js`, `1:20` scale)
- **Target Dimensions:** `0.74 × 0.50 ft` (`226 × 152 mm`) · Top lattice height `0.44 ft` (`134 mm`)
- **Must-Have Details:**
  - Sturdy segmented bamboo corner & mid posts with diagonal braces and jute-rope ties.
  - Crisscross split-bamboo overhead grid covered with lush climbing gourd vines, broad scalloped green leaves, small white blossoms, and 6–8 hanging glossy pale-green bottle gourds (*lau*) visible from below.

### 8. `pot-rack-left.glb` — 3-Tier Bamboo Pot Rack & Recycled Planters
- **Used In:** Left Model (`leftGardening.js`, `1:20` scale)
- **Target Dimensions:** Width `0.42 ft` (`128 mm`), Depth `~0.24 ft`, Height `~0.28 ft` (`85 mm`)
- **Must-Have Details:**
  - 3-tier A-frame stepped split-bamboo rack bound with twine.
  - Assorted recycled paint tins, cut plastic bottles, and clay pots arranged on the tiers filled with dark soil and miniature herbs/leafy vegetables.

### 9. `entrance-gate-middle.glb` — Rustic Bamboo Entrance Gate & Low Boundary Fence
- **Used In:** Middle Model (`middleIdealHome.js`, `1:40` scale)
- **Target Dimensions:** Gate opening `0.42 ft` (`128 mm`), Gateposts height `0.125 ft` (`38 mm`), Fence wings height `0.078 ft` (`24 mm`) spanning `X = -0.53` to `+0.54 ft`
- **Must-Have Details:**
  - Twin rustic bamboo/timber gateposts with angled side braces and jute-rope lashings.
  - Welcoming split-bamboo picket swing gate leaf opened gracefully inward (~68°).
  - Flanking low split-bamboo boundary fence wings.

---

## 4. Priority 3 — Delicate Thin-Leaf Trees (Where AI Image-to-3D Fails)

> Broadleaf trees (`Aam`, `Kathal`, `Shade Tree`, `Kola Gach`) are being generated via Nano Banana 3 + Colab `Hunyuan3D-2.1`. However, tall slender palms and airy bamboo groves fuse into solid blobs in AI 3D — please model these in Blender!

### 10. `betel-palm-left.glb` — Betel-Nut Palm (*Supari Gach*)
- **Used In:** Left Model (`leftGardening.js`, `1:20` scale)
- **Target Dimensions:** Total height `0.64 ft` (`195 mm`) · Very slender curved ringed trunk (`rBase ~0.012 ft`)
- **Must-Have Details:**
  - Gently curved segmented ringed grey-brown trunk with subtle root flare.
  - Smooth vivid-green crownshaft at the top + thin brown sheath collar.
  - Crisp 2-tier arching pinnate palm fronds with fine individual leaflets + 1–2 sun-dried golden-amber drooping dead fronds underneath (signature rural Bangladesh look!).

### 11. `bamboo-grove-middle.glb` — Bangladeshi Bamboo Grove (*Bash Jhar*)
- **Used In:** Middle Model (`middleIdealHome.js`, `1:40` scale)
- **Target Dimensions:** Total height `0.68 ft` (`207 mm`) · Clump base radius `~0.09 ft`
- **Must-Have Details:**
  - 9–11 gracefully arching segmented olive-green & golden-yellow bamboo culms rising from a subtle earthy root mound with distinct raised pale node rings.
  - Delicate side twigs and airy lance-shaped feathery bamboo leaf sprays clustered along the upper 45% of the culms.

### 12. `coconut-palm-optional.glb` — Coconut Palm (*Narikel Gach*) *(Optional / Bonus)*
- **Used In:** Optional replacement/addition for boundary palms (`0.72 ft` / `220 mm`)
- **Must-Have Details:** Curved ringed trunk, fibrous brown crown base (*chhobra*), tight cluster of green & brown coconuts, lush 3-tier arching pinnate fronds + 1 dried amber frond.

---

## 5. Priority 4 — Small Craft Props (Optional Polish)

| # | Filename | Used In | Scale & Notes |
| :--- | :--- | :--- | :--- |
| 13 | `sato-tap-station.glb` | Left (`1:20`) & Middle (`1:40`, scaled) | Blue SATO Tap plastic handwashing bucket/drum with white toggle tap spigot, lid, stand, and small soap bar tray |
| 14 | `pond-brick-ghat-middle.glb` | Middle (`1:40`) | Weathered mossy red-brick stepped landing (*Pukur Ghat*) descending into the pond water |
| 15 | `veranda-props-kit-right.glb` | Right (`1:20`) | Separate named meshes: woven cane *mora* stool (`H = 0.086 ft`), woven bamboo *kula* winnowing tray with paddy grains, rustic kerosene hurricane lantern (*hariken*) |

---

## 6. Already Completed — Do NOT Remake

- ✅ `src/assets/tiner-ghor-middle.glb` — Middle Ideal Home Main Tin-Shed House (Blender PBR, already integrated!)
- ✅ `src/assets/ngo-carry-bag.glb` — Navy iDE Product Carry Bag (Colab PBR, integrated!)
- ✅ All **12 Right-model human figures** (`ngo-woman-facilitator.glb`, 8 community women `.glb`s, 3 village kids `.glb`s — already integrated!)

---

## 7. Handled Separately via OpenRouter (`Nano Banana 3`) + Google Colab (`Hunyuan3D-2.1`)

*(No Blender modeling needed for these organic assets — only Blender Pass 4 automated cleanup/normalization runs on Colab)*:
- **Batch 1 (Concept Images Ready):** `mango_tree`, `jackfruit_tree`, `shade_tree`, `banana_clump`, `deshi_cow_brown_eating`, `deshi_cow_white_alert`, `deshi_calf_spotted`
- **Batch 2 (Next AI Concepts):** Left 2 farmers (`woman_watering`, `man_compost`), Middle 4 family members (`woman_basket`, `man_farmer`, `kid_girl`, `kid_boy`), 2 Deshi chickens (`hen_red_pecking`, `hen_cream_standing`)
- **Batch 3 (Optional AI Concepts):** `papaya_tree`, `flowering_bush_joba`, `flowering_bush_gada`, `sack_tower_bosta`, `haystack_khorer_gada`
