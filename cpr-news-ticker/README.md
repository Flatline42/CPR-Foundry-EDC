# CPR News Ticker
### A Foundry VTT v13 Module for Cyberpunk Red

Broadcasts a scrolling news ticker to all connected players. Text is pulled from a
Journal Entry you select — so you can prep your Night City headlines before the session
and fire them off with one click.

---

## Requirements

- **socketlib** — install and enable from the Foundry package browser before using this module.

---

## Installation

1. Copy the `cpr-news-ticker` folder into your Foundry `Data/modules/` directory:
   ```
   FoundryVTT/Data/modules/cpr-news-ticker/
   ```
2. Launch Foundry and go to **Configuration → Add-on Modules → Refresh**.
3. Enable both **socketlib** and **CPR News Ticker** in your world's Module Management.
4. **Fully reload** the page after enabling — socketlib must be active when the world loads.

---

## Setting Up Your Headlines Journal

1. Create a **Journal Entry** in Foundry — name it something like "News Ticker Headlines".
2. On the **first page**, write your headlines as plain paragraphs, one per paragraph:

   ```
   Militech stock surges 40% following Arasaka campus bombing

   Three Trauma Team units declared MIA in Pacifica — families await word

   New Night City curfew zone expands to include Watson district
   ```

3. Save it. The module reads the first page live every time you broadcast, so you can
   edit it between or during sessions and the next broadcast picks up the changes automatically.

Each paragraph becomes a separate headline in the ticker, separated by `★` (see
**Customization** below to change the separator character).

---

## Opening the Control Panel

Two ways, both GM-only:

- **Sidebar button:** Click the token tool (cursor icon) in the left toolbar → scroll to
  the bottom of the tools → click the **broadcast tower icon (📡)**
- **Module Settings:** Game Settings → Module Settings → CPR News Ticker → **Open Ticker Control**

---

## The Control Panel

| Field | Description |
|---|---|
| **Ticker Headline** | Short label on the left of the bar (e.g. `BREAKING NEWS`, `NET ALERT`). Max 30 characters. |
| **Source Journal Entry** | Dropdown of all journals in your world. Pick the one with your headlines. |
| **Scroll Speed** | Pixels per second. 80 = slow crawl, 120 = default, 200 = brisk, 350 = urgent. |
| **Text Color** | Color of the scrolling headline text. |
| **Label Color** | Background color of the headline label block on the left. |
| **Font** | Font used for the scrolling text. |
| **Save Settings** | Saves all settings. Only needed when something changes. |
| **Broadcast Ticker** | Fires the ticker to every connected player simultaneously. |
| **Kill Ticker** | Dismisses the ticker on everyone's screen. Players cannot close it themselves. |

---

## Mid-Session Workflow

Once configured, the day-to-day loop is just:

1. Edit your headlines journal whenever you want
2. Open the control panel (sidebar button is fastest)
3. Hit **BROADCAST TICKER**
4. Hit **KILL TICKER** when done

---

## Customization

### Separator Character

Headlines are separated by ` ★ ` by default. To change it, open `scripts/main.js` and
edit the constant near the top:

```js
const SEPARATOR = " ★ ";
```

Replace `★` with whatever you like — `//`, `>>`, `◈`, `|`, etc.

### Ticker Position

The ticker sits at the bottom of the screen. To move it to the top, open `styles/ticker.css`
and on the `#cpr-news-ticker-overlay` rule swap:

```css
bottom: 0;
border-top: 2px solid ...;
box-shadow: 0 -4px 20px ...;
```

to:

```css
top: 0;
border-bottom: 2px solid ...;
box-shadow: 0 4px 20px ...;
```

### Colors and Font

Use the **Text Color**, **Label Color**, and **Font** pickers in the control panel.
Settings are saved per-world and broadcast to all players as part of the ticker data.

---

## File Structure

```
cpr-news-ticker/
├── module.json
├── scripts/
│   └── main.js
├── styles/
│   └── ticker.css
├── templates/
│   └── ticker-control.hbs
└── README.md
```

---

## Compatibility

- Foundry VTT: **v13**
- Requires: **socketlib**
- System: Works with any system, styled for **Cyberpunk Red**
