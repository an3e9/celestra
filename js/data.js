/* =========================================================
   CELESTRA — Site content & pricing
   Edit this file to change business details, prices,
   designs and colours. No other file needs touching.
   ========================================================= */

window.CELESTRA = {
  config: {
    brand: "Celestra",
    tagline: "Ceilings & Plaster Atelier",
    // Add the business contact details here when ready. Empty values stay hidden on the site.
    phone: "",        // e.g. "+91 00000 00000"
    whatsapp: "",     // digits only with country code, e.g. "910000000000"
    email: "",
    address: "",
    hours: "",
    currency: "₹",
  },

  /* Colour palettes offered on every design (ceiling base + accent) */
  baseColors: [
    { name: "Ivory Mist",   hex: "#f3efe6" },
    { name: "Pure White",   hex: "#fbfbf9" },
    { name: "Warm Sand",    hex: "#e6d8c3" },
    { name: "Dove Grey",    hex: "#cfccc6" },
    { name: "Sage",         hex: "#c9d1c0" },
    { name: "Blush Clay",   hex: "#e5cfc4" },
    { name: "Charcoal",     hex: "#3a3a3c" },
    { name: "Midnight",     hex: "#1f2a3a" },
  ],
  accentColors: [
    { name: "Champagne Gold", hex: "#c8a96a" },
    { name: "Walnut",         hex: "#7a5134" },
    { name: "Natural Oak",    hex: "#b58a5c" },
    { name: "Graphite",       hex: "#4a4a4d" },
    { name: "Teal Velvet",    hex: "#2f5d62" },
    { name: "Terracotta",     hex: "#b5654a" },
    { name: "Royal Navy",     hex: "#25344f" },
    { name: "Soft White",     hex: "#f5f3ee" },
  ],
  ledColors: [
    { name: "Warm 3000K",  hex: "#ffc874" },
    { name: "Neutral 4000K", hex: "#fff1d6" },
    { name: "Cool 6000K",  hex: "#dff1ff" },
    { name: "Amber",       hex: "#ff9a3c" },
    { name: "Ice Blue",    hex: "#7fd0ff" },
    { name: "Rose",        hex: "#ff8fb1" },
  ],

  /* Indicative rates per sq.ft (material + labour). Final on site visit. */
  materials: [
    { id: "gypsum", name: "Gypsum Board",        rate: [85, 140],  note: "Smooth, fire-resistant, most popular" },
    { id: "pop",    name: "POP (Plaster of Paris)", rate: [90, 160], note: "Hand-crafted curves & mouldings" },
    { id: "mrgyp",  name: "Moisture-Resistant Gypsum", rate: [100, 160], note: "Green MR board — kitchens & bathrooms" },
    { id: "pvc",    name: "PVC Panels",          rate: [65, 110],  note: "Waterproof — kitchens & bathrooms" },
    { id: "grid",   name: "Grid / Mineral Fibre", rate: [60, 95],  note: "Offices, quick access to services" },
    { id: "wood",   name: "Wooden / Veneer",     rate: [260, 450], note: "Warm, premium, acoustic" },
    { id: "metal",  name: "Metal Baffle / Linear", rate: [180, 300], note: "Commercial, modern, durable" },
    { id: "stretch",name: "Stretch Ceiling",     rate: [220, 420], note: "Seamless, glossy, printable" },
  ],

  /* The design collection. `pattern` links to a renderer in patterns.js */
  designs: [
    { id: "aurora-cove",   name: "Aurora Cove",      pattern: "tray",        material: "gypsum", rooms: ["living","bedroom"], style: "Modern",    base: "#f3efe6", accent: "#c8a96a", led: "#ffc874", rate: 120, desc: "A floating peripheral drop with a hidden LED cove that washes the ceiling in warm light. Timeless and the most-requested design." },
    { id: "regal-tier",    name: "Regal Two-Tier",   pattern: "double",      material: "pop",    rooms: ["living","dining"],  style: "Luxury",    base: "#fbfbf9", accent: "#c8a96a", led: "#ffc874", rate: 165, desc: "Two stepped layers with a gold-accented inner band. Adds height and grandeur to living and dining spaces." },
    { id: "heritage-coffer",name:"Heritage Coffer",  pattern: "coffered",    material: "pop",    rooms: ["living","dining","commercial"], style: "Classic", base: "#f3efe6", accent: "#e6d8c3", led: "#fff1d6", rate: 185, desc: "Deep coffered grid inspired by classical architecture — each recess lit by a single downlight." },
    { id: "halo-orbit",    name: "Halo Orbit",       pattern: "circle",      material: "gypsum", rooms: ["bedroom","living","dining"], style: "Modern",    base: "#fbfbf9", accent: "#e5cfc4", led: "#ffc874", rate: 150, desc: "A circular recessed dome ringed with LED — perfect above a bed or a round dining table." },
    { id: "ocean-wave",    name: "Ocean Wave",       pattern: "wave",        material: "pop",    rooms: ["living","commercial"], style: "Contemporary", base: "#f3efe6", accent: "#cfccc6", led: "#fff1d6", rate: 210, desc: "Flowing sculpted curves that bring movement to large halls, lobbies and showrooms." },
    { id: "nordic-slat",   name: "Nordic Slat",      pattern: "slats",       material: "wood",   rooms: ["living","bedroom","commercial"], style: "Scandinavian", base: "#2a2a2a", accent: "#b58a5c", led: "#ffc874", rate: 340, desc: "Natural oak slats over a dark acoustic backing. Warm, quiet and architectural." },
    { id: "walnut-linear", name: "Walnut Linear",    pattern: "slats",       material: "wood",   rooms: ["living","commercial"], style: "Luxury", base: "#1c1c1c", accent: "#7a5134", led: "#ffc874", rate: 380, desc: "Rich walnut baffles with linear light — boutique-hotel energy for your home." },
    { id: "office-grid",   name: "Office Grid Pro",  pattern: "grid",        material: "grid",   rooms: ["commercial"],       style: "Functional", base: "#fbfbf9", accent: "#d9d9d9", led: "#dff1ff", rate: 75,  desc: "2×2 ft mineral-fibre tiles with integrated LED panels. Clean, acoustic, easy to maintain." },
    { id: "prism-facet",   name: "Prism Facet",      pattern: "geometric",   material: "gypsum", rooms: ["living","commercial"], style: "Contemporary", base: "#f3efe6", accent: "#c8a96a", led: "#ffc874", rate: 195, desc: "Angular faceted planes that catch light differently through the day." },
    { id: "minimal-line",  name: "Minimal Line",     pattern: "linear",      material: "gypsum", rooms: ["living","bedroom","kitchen","commercial"], style: "Minimal", base: "#fbfbf9", accent: "#3a3a3c", led: "#fff1d6", rate: 110, desc: "A flat, seamless ceiling cut with crisp profile-light lines. Less is more." },
    { id: "skylight",      name: "Skylight Stretch", pattern: "sky",         material: "stretch",rooms: ["bedroom","bathroom","commercial"], style: "Statement", base: "#f3efe6", accent: "#6fa8d6", led: "#fff1d6", rate: 320, desc: "A printed stretch membrane that opens your room to the sky — kids' rooms, spas, cafés." },
    { id: "aqua-pvc",      name: "Aqua PVC",         pattern: "pvc",         material: "pvc",    rooms: ["kitchen","bathroom"], style: "Practical", base: "#fbfbf9", accent: "#cfccc6", led: "#fff1d6", rate: 85,  desc: "Waterproof, termite-proof PVC planks — ideal for kitchens, bathrooms and balconies." },
    { id: "royal-cross",   name: "Royal Cross",      pattern: "cross",       material: "gypsum", rooms: ["living","dining"],  style: "Luxury",    base: "#f3efe6", accent: "#7a5134", led: "#ffc874", rate: 175, desc: "A cove frame intersected by veneer beams — a signature centrepiece for living rooms." },
    { id: "titan-baffle",  name: "Titan Baffle",     pattern: "baffle",      material: "metal",  rooms: ["commercial"],       style: "Industrial", base: "#2b2b2d", accent: "#9aa0a6", led: "#dff1ff", rate: 240, desc: "Aluminium baffles for offices, retail and airports — open, modern, service-friendly." },
    { id: "honeycomb",     name: "Honeycomb",        pattern: "hex",         material: "gypsum", rooms: ["commercial","living"], style: "Contemporary", base: "#fbfbf9", accent: "#c8a96a", led: "#ffc874", rate: 230, desc: "Hexagonal cells with gold edging — bold, geometric and unforgettable." },
    { id: "midnight-cove", name: "Midnight Cove",    pattern: "tray",        material: "gypsum", rooms: ["bedroom","commercial"], style: "Moody",  base: "#1f2a3a", accent: "#c8a96a", led: "#7fd0ff", rate: 135, desc: "A deep navy cove with cool LED — cinematic for media rooms and master bedrooms." },
    { id: "chef-line",    name: "Chef's Line",      pattern: "linear",      material: "mrgyp",  rooms: ["kitchen"],          style: "Practical", base: "#fbfbf9", accent: "#3a3a3c", led: "#fff1d6", rate: 125, desc: "Moisture-resistant gypsum with bright task-light lines over the counters — clean, easy to wipe and shadow-free for cooking." },
    { id: "hearth-cove",  name: "Hearth Cove",      pattern: "tray",        material: "mrgyp",  rooms: ["kitchen","dining"], style: "Modern",    base: "#f3efe6", accent: "#7a5134", led: "#ffc874", rate: 135, desc: "A slim cove in moisture-resistant board — a warm evening glow over the island with bright downlights for prep." },
    { id: "teak-pvc",     name: "Teak Plank PVC",   pattern: "pvc",         material: "pvc",    rooms: ["bathroom","kitchen"], style: "Warm",    base: "#c9a27a", accent: "#8a6040", led: "#ffc874", rate: 95,  desc: "Waterproof PVC planks with a teak finish — the warmth of wood that never swells, rots or needs polishing." },
    { id: "spa-cove",     name: "Spa Cove",         pattern: "tray",        material: "mrgyp",  rooms: ["bathroom"],         style: "Spa",       base: "#fbfbf9", accent: "#9aa0a6", led: "#dff1ff", rate: 140, desc: "A moisture-resistant cove with cool, calming light — a hotel-bathroom feel, rated for steam and humidity." },
    { id: "spa-halo",     name: "Spa Halo",         pattern: "circle",      material: "mrgyp",  rooms: ["bathroom"],         style: "Spa",       base: "#fbfbf9", accent: "#cfccc6", led: "#dff1ff", rate: 150, desc: "A round recessed halo above the bath or shower zone, with sealed, splash-proof lights." },
  ],

  /* Room types for the 3D rooms. "commercial" designs show in the office. */
  roomTypes: [
    { id: "living",   name: "Living room" },
    { id: "bedroom",  name: "Bedroom" },
    { id: "dining",   name: "Dining" },
    { id: "kitchen",  name: "Kitchen" },
    { id: "bathroom", name: "Bathroom" },
    { id: "commercial", name: "Office" },
  ],

  services: [
    { icon: "layers", title: "Gypsum False Ceiling", text: "Seamless boards on galvanised framing — fire-rated, crack-resistant, and ready for any lighting plan." },
    { icon: "brush",  title: "POP Ceilings & Moulding", text: "Hand-crafted cornices, curves, domes and classical mouldings by our master craftsmen." },
    { icon: "drop",   title: "PVC & Moisture-Proof", text: "Waterproof, termite-proof panels for kitchens, bathrooms, balconies and semi-open areas." },
    { icon: "grid",   title: "Grid & Acoustic Ceilings", text: "Mineral-fibre and metal tiles for offices, clinics and retail with easy service access." },
    { icon: "wood",   title: "Wooden & Baffle Ceilings", text: "Veneer, solid wood and aluminium baffles that bring warmth and acoustic comfort." },
    { icon: "wall",   title: "Internal Plastering", text: "Sand-cement and gypsum plaster with laser levelling for perfectly true, paint-ready walls." },
    { icon: "home",   title: "External Plastering", text: "Weatherproof double-coat and sand-faced finishes engineered for monsoon durability." },
    { icon: "spark",  title: "Putty, Texture & Lighting", text: "Wall putty, designer textures, cove LEDs, profile lights and complete electrical integration." },
  ],


  faqs: [
    { q: "How much does a false ceiling cost per sq.ft?", a: "Gypsum typically ranges ₹85–140/sq.ft, POP ₹90–160, PVC ₹65–110 and wooden ₹260–450, including material and labour. Lighting, cove LEDs and painting are quoted separately. Use our calculator for an instant estimate — the final quote comes after a free site measurement." },
    { q: "How long does installation take?", a: "A typical 2BHK is completed in 5–8 working days including framing, boarding, jointing and primer. Plastering timelines depend on area and curing — we share a day-by-day schedule before starting." },
    { q: "Will a false ceiling reduce my room height?", a: "A peripheral cove usually drops only 4–6 inches at the edges while keeping the centre at full height. As civil engineers we plan drops around beams and AC ducts so the room never feels low." },
    { q: "Do you provide a warranty?", a: "Yes — every project comes with a written workmanship warranty, with the terms shared along with your quotation. We use only branded boards and galvanised (GI) framing." },
    { q: "Can you handle electrical and lighting too?", a: "Absolutely. We plan the lighting layout with the ceiling — cove LEDs, spotlights, profile lights, fans and AC cut-outs — and our electricians do the wiring so you deal with one team." },
    { q: "Is the photo visualizer accurate?", a: "It's a realistic preview to help you choose a style and colour. During the free site visit we refine it with exact measurements and can share a detailed 3D render before work begins." },
  ],
};
