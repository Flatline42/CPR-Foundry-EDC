// CPR News Ticker - Main Module
// Foundry VTT v13 | Cyberpunk Red
// Requires: socketlib

const MODULE_ID = "cpr-news-ticker";

// socketlib socket handle — set during socketlib.ready
let socket;

// ─── News Ticker Window ───────────────────────────────────────────────────────
const SEPARATOR = " ★ ";

const FOUNDRY_FONTS = [
  { value: "'Share Tech Mono', monospace",   label: "Share Tech Mono (default)" },
  { value: "'Signika', sans-serif",           label: "Signika" },
  { value: "'Modesto Condensed', sans-serif", label: "Modesto Condensed" },
  { value: "'Palatino Linotype', serif",      label: "Palatino Linotype" },
  { value: "'Arial', sans-serif",             label: "Arial" },
  { value: "'Bruno Ace SC', sans-serif",      label: "Bruno Ace SC" },
  { value: "'Amarante', serif",               label: "Amarante" },
  { value: "'Roboto', sans-serif",            label: "Roboto" },
  { value: "'Roboto Slab', serif",            label: "Roboto Slab" },
  { value: "'Oswald', sans-serif",            label: "Oswald" },
];

class NewsTickerWindow {
  static _instance = null;

  static render(text, headline = "BREAKING NEWS", speed = 120, textColor = "#00e5ff", labelColor = "#ff003c", font = "'Share Tech Mono', monospace", position = "bottom") {
    this.close();

    const el = document.createElement("div");
    el.id = "cpr-news-ticker-overlay";
    el.innerHTML = `
      <div class="cpr-ticker-bar">
        <div class="cpr-ticker-label">
          <span class="cpr-ticker-label-icon">▶</span>
          <span class="cpr-ticker-label-text"></span>
        </div>
        <div class="cpr-ticker-track-wrapper">
          <div class="cpr-ticker-track">
            <span class="cpr-ticker-text"></span>
            <span class="cpr-ticker-text" aria-hidden="true"></span>
          </div>
        </div>
        <button class="cpr-ticker-close" title="Close Ticker">&#x2715;</button>
      </div>
    `;

    el.style.setProperty("--cpr-text-color", textColor);
    el.style.setProperty("--cpr-label-color", labelColor);
    el.style.setProperty("--cpr-ticker-font", font);
    el.classList.toggle("cpr-position-top", position === "top");

    el.querySelector(".cpr-ticker-label-text").textContent = headline;
    el.querySelectorAll(".cpr-ticker-text").forEach(span => {
      span.textContent = text;
    });

    document.body.appendChild(el);
    this._instance = el;

    if (!game.user.isGM) {
      el.querySelector(".cpr-ticker-close").style.display = "none";
    }

    el.querySelector(".cpr-ticker-close").addEventListener("click", () => {
      socket.executeForEveryone("closeTicker");
    });

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const track = el.querySelector(".cpr-ticker-track");
        const firstSpan = el.querySelector(".cpr-ticker-text");
        if (!track || !firstSpan) return;

        const contentWidth = firstSpan.offsetWidth;
        if (contentWidth === 0) return;

        const duration = contentWidth / speed;

        document.getElementById("cpr-ticker-dynamic-style")?.remove();
        const style = document.createElement("style");
        style.id = "cpr-ticker-dynamic-style";
        style.textContent = `
          @keyframes cpr-scroll-ticker-dynamic {
            0%   { transform: translateX(100vw); }
            100% { transform: translateX(-${contentWidth}px); }
          }
        `;
        document.head.appendChild(style);

        track.style.animation = `cpr-scroll-ticker-dynamic ${duration}s linear infinite`;
      });
    });
  }

  static close() {
    if (this._instance) {
      this._instance.remove();
      this._instance = null;
    }
    document.getElementById("cpr-news-ticker-overlay")?.remove();
    document.getElementById("cpr-ticker-dynamic-style")?.remove();
  }
}

// ─── Socketlib Registered Functions ──────────────────────────────────────────
function showTicker({ text, headline, speed, textColor, labelColor, font, position }) {
  NewsTickerWindow.render(text, headline, speed, textColor, labelColor, font, position);
}

function closeTicker() {
  NewsTickerWindow.close();
}

// ─── Ticker Control Application ──────────────────────────────────────────────
class TickerControlApp extends FormApplication {
  static get defaultOptions() {
    return foundry.utils.mergeObject(super.defaultOptions, {
      id: "cpr-ticker-control",
      title: "NEWS TICKER CONTROL",
      template: `modules/${MODULE_ID}/templates/ticker-control.hbs`,
      width: 500,
      height: "auto",
      resizable: false,
      classes: ["cpr-ticker-control-app"],
    });
  }

  // Required by FormApplication; we handle saving manually via buttons
  async _updateObject(_event, _formData) {}

  getData() {
    const journals = game.journal.contents
      .slice()
      .sort((a, b) => a.name.localeCompare(b.name))
      .map(j => ({ id: j.id, name: j.name }));
    return {
      journals,
      savedJournalId:  game.settings.get(MODULE_ID, "selectedJournal"),
      savedHeadline:   game.settings.get(MODULE_ID, "headline"),
      savedSpeed:      game.settings.get(MODULE_ID, "scrollSpeed"),
      savedTextColor:  game.settings.get(MODULE_ID, "textColor"),
      savedLabelColor: game.settings.get(MODULE_ID, "labelColor"),
      savedFont:       game.settings.get(MODULE_ID, "font"),
      savedPosition:   game.settings.get(MODULE_ID, "position"),
      fonts:           FOUNDRY_FONTS,
    };
  }

  activateListeners(html) {
    super.activateListeners(html);

    html.find("#cpr-label-color-input").on("input", (e) => {
      html.find(".cpr-color-swatch[data-for='label']").css("background", e.target.value);
    });
    html.find("#cpr-text-color-input").on("input", (e) => {
      html.find(".cpr-color-swatch[data-for='text']").css("background", e.target.value);
    });

    html.find("#cpr-save-journal").click(() => {
      const journalId  = html.find("#cpr-journal-select").val();
      const headline   = html.find("#cpr-headline-input").val() || "BREAKING NEWS";
      const speed      = parseInt(html.find("#cpr-speed-input").val()) || 120;
      const textColor  = html.find("#cpr-text-color-input").val() || "#00e5ff";
      const labelColor = html.find("#cpr-label-color-input").val() || "#ff003c";
      const font       = html.find("#cpr-font-select").val() || "'Share Tech Mono', monospace";
      const position   = html.find("#cpr-position-toggle").is(":checked") ? "top" : "bottom";

      game.settings.set(MODULE_ID, "selectedJournal", journalId);
      game.settings.set(MODULE_ID, "headline",        headline);
      game.settings.set(MODULE_ID, "scrollSpeed",     Math.min(Math.max(speed, 30), 600));
      game.settings.set(MODULE_ID, "textColor",       textColor);
      game.settings.set(MODULE_ID, "labelColor",      labelColor);
      game.settings.set(MODULE_ID, "font",            font);
      game.settings.set(MODULE_ID, "position",        position);
      ui.notifications.info("CPR Ticker: Settings saved.");
    });

    html.find("#cpr-broadcast-ticker").click(async () => {
      const journalId  = game.settings.get(MODULE_ID, "selectedJournal");
      const headline   = game.settings.get(MODULE_ID, "headline") || "BREAKING NEWS";
      const speed      = game.settings.get(MODULE_ID, "scrollSpeed");
      const textColor  = game.settings.get(MODULE_ID, "textColor");
      const labelColor = game.settings.get(MODULE_ID, "labelColor");
      const font       = game.settings.get(MODULE_ID, "font");
      const position   = game.settings.get(MODULE_ID, "position");

      if (!journalId) {
        ui.notifications.warn("CPR Ticker: Please select and save a Journal Entry first.");
        return;
      }

      const journal = game.journal.get(journalId);
      if (!journal) {
        ui.notifications.error("CPR Ticker: Journal Entry not found.");
        return;
      }

      const page = journal.pages.contents[0];
      let text = "";
      if (page) {
        if (page.type === "text") {
          const tmp = document.createElement("div");
          tmp.innerHTML = page.text.content || "";

          const SENTINEL = "|||SPLIT|||";
          tmp.querySelectorAll("p, h1, h2, h3, h4, h5, h6, li, br").forEach(el => {
            el.insertAdjacentText("afterend", SENTINEL);
          });

          const headlines = tmp.innerText
            .split(SENTINEL)
            .map(s => s.replace(/\n+/g, " ").trim())
            .filter(s => s.length > 0);
          text = headlines.join(SEPARATOR);
        } else {
          text = page.name || journal.name;
        }
      } else {
        text = journal.name;
      }

      if (!text) {
        ui.notifications.warn("CPR Ticker: Journal Entry appears to be empty.");
        return;
      }

      socket.executeForEveryone("showTicker", { text, headline, speed, textColor, labelColor, font, position });
    });

    html.find("#cpr-close-ticker").click(() => {
      socket.executeForEveryone("closeTicker");
    });
  }
}

// ─── Settings ────────────────────────────────────────────────────────────────
function registerSettings() {
  game.settings.register(MODULE_ID, "selectedJournal", {
    name: "Selected Journal Entry", scope: "world", config: false, type: String, default: "",
  });
  game.settings.register(MODULE_ID, "headline", {
    name: "Ticker Headline Label", scope: "world", config: false, type: String, default: "BREAKING NEWS",
  });
  game.settings.register(MODULE_ID, "scrollSpeed", {
    name: "Scroll Speed (px/s)", scope: "world", config: false, type: Number, default: 120,
  });
  game.settings.register(MODULE_ID, "textColor", {
    name: "Text Color", scope: "world", config: false, type: String, default: "#00e5ff",
  });
  game.settings.register(MODULE_ID, "labelColor", {
    name: "Label Color", scope: "world", config: false, type: String, default: "#ff003c",
  });
  game.settings.register(MODULE_ID, "font", {
    name: "Font", scope: "world", config: false, type: String, default: "'Share Tech Mono', monospace",
  });
  game.settings.register(MODULE_ID, "position", {
    name: "Position", scope: "world", config: false, type: String, default: "bottom",
  });

  game.settings.registerMenu(MODULE_ID, "tickerControl", {
    name: "News Ticker Control",
    label: "Open Ticker Control",
    hint: "Select a journal entry and broadcast the ticker to all players.",
    icon: "fas fa-broadcast-tower",
    type: TickerControlApp,
    restricted: true,
  });
}

// ─── Scene Controls Button ────────────────────────────────────────────────────
Hooks.on("getSceneControlButtons", (controls) => {
  if (!game.user.isGM) return;
  const tokenControls = controls.tokens;
  if (!tokenControls) return;
  tokenControls.tools.newsTicker = {
    name: "newsTicker",
    title: "News Ticker",
    icon: "fas fa-broadcast-tower",
    order: Object.keys(tokenControls.tools).length,
    button: true,
    onChange: () => new TickerControlApp().render(true),
  };
});

// ─── Init ─────────────────────────────────────────────────────────────────────
Hooks.once("init", () => {
  console.log(`${MODULE_ID} | Initializing CPR News Ticker`);
  registerSettings();
  foundry.applications.handlebars.loadTemplates([
    `modules/${MODULE_ID}/templates/ticker-control.hbs`,
  ]);
});

Hooks.once("socketlib.ready", () => {
  socket = socketlib.registerModule(MODULE_ID);
  socket.register("showTicker", showTicker);
  socket.register("closeTicker", closeTicker);
  console.log(`${MODULE_ID} | Socketlib registered`);
});

Hooks.once("ready", () => {
  if (!socket) {
    console.warn(`${MODULE_ID} | socketlib not found — enable socketlib and reload. Using raw socket fallback.`);
    ui.notifications.warn("CPR News Ticker: socketlib is not enabled. Please enable socketlib and reload for full functionality.");

    game.socket.on(`module.${MODULE_ID}`, (data) => {
      if (data.action === "showTicker") showTicker(data);
      if (data.action === "closeTicker") closeTicker();
    });

    socket = {
      executeForEveryone(fn, args = {}) {
        game.socket.emit(`module.${MODULE_ID}`, { action: fn, ...args });
        if (fn === "showTicker") showTicker(args);
        if (fn === "closeTicker") closeTicker();
      }
    };
  }

  console.log(`${MODULE_ID} | Ready`);
});
