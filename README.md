# Celestra — Ceilings & Plaster Atelier

A static website for a false-ceiling and plastering company. It has no build step and no backend. It works on phones, tablets and desktops.

**Live site:** https://celestra-khaki.vercel.app. Every push to `main` on GitHub redeploys it automatically through Vercel.

## Run locally
```powershell
python -m http.server 5190
```
Then open http://localhost:5190. Opening the file directly doesn't work: the 3D studio needs a server.

## Change business details, prices and designs
Everything is in **`js/data.js`**:
- `config`: phone, WhatsApp number (digits only, with country code), email, address, hours. They are empty now. Anything left empty is hidden on the site, and enquiry buttons only prepare the message until a WhatsApp number or email is added.
- `materials`: rate ranges per sq.ft shown in the pricing list and the calculator
- `designs`: the designs (name, pattern, colours, ₹/sq.ft, the rooms each suits, description)
- `roomTypes`: the room filters / 3D rooms (living, bedroom, dining, kitchen, bathroom, office)
- `baseColors` / `accentColors` / `ledColors`: the colour swatches
- `services`, `faqs`


## Features
- **Hero showcase**: a room preview that cycles through designs with a "ceiling sweep" transition and a day/night toggle
- **Collection**: designs rendered in real 3D rooms. Choosing a room (Living, Bedroom, Dining, Kitchen, Bathroom, Office) shows only the designs that suit it, each rendered inside that room
- **Colour wheel**: every colour row ends with a wheel swatch that opens a full colour wheel with brightness and a hex code, for any custom shade
- **Ceiling Lens visualizer**: visitors take or upload a photo of their room, drag 4 corners to fit the ceiling, then apply a design. They can change the colour, accent and LED colour, switch day/night, adjust scale and intensity, rotate the design, compare before/after, download the image and get a price estimate
- **3D Studio**: a live Three.js room with 3D models of each ceiling. It never moves on its own. Visitors can drag to look around, zoom, and jump between viewpoints (Overview, Look up, From the corner, From the sofa). They can switch between day, evening and night, turn the LED coves, spotlights and lamps on or off, adjust brightness and change colours
- The gallery, hero and sample room are real 3D renders of the same scene. The design detail view embeds the live 3D room
- **Calculator**: gives a cost breakdown for ceiling, cove LED, spotlights, painting and plastering
- Enquiries go to WhatsApp or email with the details filled in, so no server is needed

## Deploy
Upload the folder to any static host (Netlify, Vercel, GitHub Pages or cPanel hosting). The site needs an internet connection for Google Fonts and the Three.js CDN.
