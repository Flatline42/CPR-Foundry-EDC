/*
=====================================
CYBERPUNK RED CHARACTER LEVEL UP
=====================================
Author: Christino Phrappuccino
Updated by: Sean Westberg
Version: 2.7.0
Description: A comprehensive character progression system for Cyberpunk RED Foundry VTT System
Features: Gamified leveling, role management, skill upgrades, IP tracking
Last Updated: 12/13/2026
Changelog
(2.7.0): Fixed Maker role skill and specilization skills. Verified for v13.
(2.6.0): Header flavor-stat overhaul.
     Rank title/icon now driven by actor.system.reputation.value (0-10) instead of Level.
     Level pacing divisor changed from 1720 to 500 IP/level (CharacterLevelUpApp.IP_PER_LEVEL).
     "Total IP Spent" relabeled "Total IP Value".
     Specialization now selects by count of owned skills at Rank 5+ per category (tiebreak:
     average rank), instead of raw point sum, which favored broad low-investment categories
     over narrow deep ones. Fixed a related bug where zero-level placeholder skill items were
     polluting the category average.
     Threat Level overhaul: combat skills now weighted by Skill Base (STAT+Level) instead of
     raw Level; added a peak-skill mastery spike bonus; added a derived Interface/Quickhack
     threat table (CharacterLevelUpApp.INTERFACE_THREAT, CEMK p.16); added a REF 8+ Ranged/
     Autofire dodge bonus; added BODY-above-8 cyberware tiers.
     All Compare Skills dialog duplicates (_getSpecialization, _calculateThreatLevel) updated
     to match, for consistency between the main card and the comparison view.
Fix (2.4.4): Surgery specialty now correctly grants 2 Surgery Skill points per point allocated (CRB p.150)
     Sub-ability rank stores raw spend; Surgery skill item stores doubled value separately.
     Medical Tech skill auto-recalculates from Pharmaceuticals + Cryosystem Operation points.
     Medicine role allocation dialog now filters to show only allocatable abilities (Cryo, Pharma, Surgery).
=====================================
*/
// =====================================
// Macro Settings & Configurations
// =====================================
// Color Configuration
const CYBERPUNK_COLORS = {
  primary: "#FFD700",     //#FFD700 Primary Yellow
  secondary: "#F65261",   //#F65261 Secondary Red  
  background: "#2e2e2e"   //#2e2e2e Background Grey
};

// Player Comparison Configuration
const PLAYER_COMPARISON_CONFIG = {
  mode: "players", // Options: "off", "players", "scene"
  // "off" = Disable compare skills feature entirely
  // "players" = Compare with all player-owned characters in the world (default)
  // "scene" = Compare with characters that have tokens in current scene 
};

// Audio Configuration
const CYBERPUNK_AUDIO = {
  upgradeSound: "",    // Add your upgrade audio file URL or path here
  refundSound: "",     // Add your refund audio file URL or path here
  enabled: true
};

// Audio playback functions
function playUpgradeSound() {
  if (CYBERPUNK_AUDIO.enabled && CYBERPUNK_AUDIO.upgradeSound) {
    try {
      const audio = new Audio(CYBERPUNK_AUDIO.upgradeSound);
      audio.volume = 0.5;
      audio.play().catch(e => console.warn("Could not play upgrade audio:", e));
    } catch (e) {
      console.warn("Upgrade audio playback error:", e);
    }
  }
}

function playRefundSound() {
  if (CYBERPUNK_AUDIO.enabled && CYBERPUNK_AUDIO.refundSound) {
    try {
      const audio = new Audio(CYBERPUNK_AUDIO.refundSound);
      audio.volume = 0.5;
      audio.play().catch(e => console.warn("Could not play refund audio:", e));
    } catch (e) {
      console.warn("Refund audio playback error:", e);
    }
  }
}

// CSS Stylings
const style = `
<style>
    :root {
        --cp-primary: ${CYBERPUNK_COLORS.primary};
        --cp-secondary: ${CYBERPUNK_COLORS.secondary};
        --cp-background: ${CYBERPUNK_COLORS.background};
    }

    .character-selection-container {
        background-color: #1b1b1b;
        padding: 15px;
        color: #ffffff;
        border: 2px solid var(--cp-primary);
        border-radius: 0px;
        max-height: 550px;
        overflow-y: auto;
        width: 100%;
    }
    
    /* Character header and stats */
    .character-header {
        display: flex;
        align-items: center;
        gap: 20px;
        padding: 15px;
        background: var(--cp-background);
        border: 1px solid var(--cp-primary);
        border-radius: 5px;
        margin-bottom: 15px;
    }
    .character-portrait-section {
        flex-shrink: 0;
    }
    .character-portrait-large {
        width: 12rem;
        height: 12rem;
        border-radius: 5%;
        border: 2px solid var(--cp-primary);
    }
    .character-details-section {
        flex-grow: 1;
    }
    .character-name-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 8px;
    }
    .character-name {
        font-size: 1.4em;
        font-weight: bold;
        color: var(--cp-primary);
    }
    .character-level {
        font-size: 1.2em;
        font-weight: bold;
        color: var(--cp-secondary);
        background: rgba(246, 82, 97, 0.1);
        padding: 4px 8px;
        border-radius: 3px;
        border: 1px solid var(--cp-secondary);
    }
    .progress-bar-container {
        margin-bottom: 8px;
    }
    .progress-bar {
        width: 100%;
        height: 8px;
        background: #444;
        border-radius: 4px;
        overflow: hidden;
        margin-bottom: 4px;
    }
    .progress-fill {
        height: 100%;
        background: linear-gradient(90deg, var(--cp-primary), var(--cp-secondary));
        transition: width 0.3s ease;
    }
    .progress-text {
        font-size: 0.8em;
        color: #BBBBBB;
    }
    .rank-insignia {
        margin-top: 8px;
        text-align: center;
        padding: 6px;
        background: rgba(255, 215, 0, 0.1);
        border: 1px solid var(--cp-primary);
        border-radius: 3px;
    }
    .rank-insignia i {
        font-size: 1.2em;
        color: var(--cp-primary);
        margin-bottom: 2px;
        display: block;
    }
    .rank-title {
        font-size: 0.7em;
        color: var(--cp-primary);
        font-weight: bold;
        text-transform: uppercase;
        letter-spacing: 0.5px;
    }
    .character-stats {
        display: flex;
        flex-direction: column;
        gap: 4px;
        margin-bottom: 8px;
    }
    .stat-row {
        display: flex;
        gap: 20px;
    }
    .stat-item {
        font-size: 0.9em;
        color: #BBBBBB;
        flex: 1;
        display: flex;
        align-items: center;
        gap: 8px;
    }
    .stat-value {
        color: var(--cp-secondary);
        font-weight: bold;
    }
    .stat-value.specialization {
        color: #9C27B0;
    }
    .stat-value.threat-level {
        font-weight: bold;
        text-shadow: 0 0 4px currentColor;
    }
    .skill-categories-summary {
        background: rgba(255, 215, 0, 0.05);
        border: 1px solid rgba(255, 215, 0, 0.2);
        border-radius: 3px;
        padding: 8px;
        cursor: help;
    }
    .categories-grid {
        display: grid;
        grid-template-columns: repeat(2, 1fr);
        gap: 6px;
        font-size: 0.8em;
    }
    .category-stat {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 3px 6px;
        background: rgba(255, 215, 0, 0.1);
        border-radius: 2px;
        min-width: 120px;
    }
    .category-name {
        color: var(--cp-primary);
        font-weight: bold;
        font-size: 0.7em;
        white-space: nowrap;
    }
    .category-value {
        color: var(--cp-secondary);
        font-weight: bold;
    }
    
    /* Navigation menu */
    .navigation-menu {
        margin: 15px 0;
        padding: 10px;
        background: rgba(255, 215, 0, 0.05);
        border: 1px solid rgba(255, 215, 0, 0.2);
        border-radius: 3px;
        width: 100%;
    }
    .nav-title {
        text-align: center;
        font-weight: bold;
        color: var(--cp-primary);
        margin-bottom: 8px;
        font-size: 0.9em;
        text-transform: uppercase;
        letter-spacing: 1px;
    }
    .nav-buttons {
        display: flex;
        flex-direction: column;
        gap: 6px;
    }
    .nav-row {
        display: flex;
        gap: 4px;
        justify-content: center;
    }
    .nav-btn {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 4px;
        padding: 6px 8px;
        background: var(--cp-background) !important;
        border: 1px solid var(--cp-primary) !important;
        border-radius: 3px !important;
        color: var(--cp-primary) !important;
        cursor: pointer;
        transition: all 0.2s ease;
        font-size: 0.7em;
        flex: 1;
        min-width: 95px;
        white-space: nowrap;
        font-family: inherit !important;
        font-weight: bold !important;
        text-transform: uppercase !important;
        letter-spacing: 0.3px !important;
    }
    .nav-btn:hover {
        background: var(--cp-primary) !important;
        color: #000000 !important;
        transform: scale(1.03);
        box-shadow: 0 0 6px var(--cp-primary);
    }
    .nav-btn i {
        font-size: 1em;
    }
    
    /* Role section styling */
    .role-section-header {
        font-size: 1.6em;
        font-weight: bold;
        color: #000000;
        background: linear-gradient(135deg, var(--cp-primary), #FFA500);
        text-align: center;
        padding: 12px;
        margin-bottom: 15px;
        border-radius: 8px;
        text-transform: uppercase;
        letter-spacing: 2px;
        border: 2px solid var(--cp-primary);
        box-shadow: 0 4px 8px rgba(255, 215, 0, 0.3);
    }
    .role-abilities-list {
        margin: 15px 0;
        display: flex;
        flex-wrap: wrap;
        gap: 5px;
        justify-content: center;
        width: 100%;
    }
    .add-role-section {
        margin-top: 20px;
        padding-top: 15px;
        border-top: 2px solid rgba(255, 215, 0, 0.3);
    }
    .role-badges-container {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        margin-bottom: 15px;
        padding: 10px;
        background: rgba(255, 215, 0, 0.05);
        border: 1px solid rgba(255, 215, 0, 0.2);
        border-radius: 5px;
    }
    .role-badge {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 6px 12px;
        background: linear-gradient(135deg, var(--cp-primary), #FFA500);
        color: #000000;
        border-radius: 15px;
        font-weight: bold;
        font-size: 0.85em;
        border: 2px solid var(--cp-primary);
        box-shadow: 0 2px 4px rgba(255, 215, 0, 0.3);
    }
    .role-badge i {
        font-size: 1.1em;
    }
    .role-badge-rank {
        background: rgba(0, 0, 0, 0.2);
        padding: 2px 6px;
        border-radius: 8px;
        font-size: 0.8em;
        margin-left: 4px;
    }
    
    /* Skills and categories */
    .options-container {
        display: flex;
        flex-direction: column;
        gap: 5px;
    }
    .category-title {
        font-size: 1.4em;
        font-weight: 600;
        color: #000000;
        background-color: var(--cp-primary);
        padding: 8px;
        margin: 5px 0 5px;
        text-align: center;
        border-radius: 5px;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        transition: all 0.2s ease;
        user-select: none;
        position: relative;
    }
    .category-title:hover {
        background-color: #ffed4a;
        transform: scale(1.01);
    }
    .category-title i {
        font-size: 1.2em;
    }
    .category-title.collapsed {
        background-color: #b8860b;
    }
    .category-title::after {
        content: "▼";
        position: absolute;
        right: 12px;
        font-size: 0.8em;
        transition: transform 0.3s ease;
    }
    .category-title.collapsed::after {
        transform: rotate(-90deg);
    }
    .skill-category {
        display: flex;
        flex-wrap: wrap;
        gap: 5px;
        justify-content: center;
        padding: .5em;
        max-height: 1000px;
        overflow: hidden;
        transition: all 0.4s ease-in-out;
        opacity: 1;
    }
    .skill-category.collapsed {
        max-height: 0;
        padding: 0 .5em;
        opacity: 0;
    }
    .cyber-tile.skill-card {
        background: var(--cp-background);
        padding: .8em;
        border-radius: 5px;
        border: 1px solid var(--cp-primary);
        transition: transform 0.2s, box-shadow 0.2s;
        display: flex;
        flex-direction: column;
        align-items: center;
        cursor: pointer;
        width: 160px;
    }
    .cyber-tile.skill-card:hover {
        transform: scale(1.05);
        box-shadow: 0 0 8px var(--cp-primary);
    }
    .cyber-tile.skill-card.selected {
        position: relative;
        overflow: hidden;
        box-shadow: 0 0 12px #00FF00;
        border: 2px solid #00FF00;
    }
    .cyber-tile.skill-card[data-max-level="true"] {
        border: 2px solid var(--cp-secondary); 
    }
    .cyber-tile.skill-card[data-max-level="true"] .pip {
        background-color: var(--cp-secondary); 
    }
    .cyber-tile.skill-card.selected::before {
        content: "";
        position: absolute;
        top: -100%;
        left: 0;
        width: 100%;
        height: 200%;
        background: linear-gradient(180deg, transparent, rgba(0, 255, 0, 0.2), transparent);
        animation: scanAnimation 3s infinite;
    }
    @keyframes scanAnimation {
        0% { top: -100%; }
        100% { top: 100%; }
    }
    .skill-icon-container {
        margin-bottom: 1px;
    }
    .skill-icon {
        font-size: 1.8em;
        color: var(--cp-secondary);
    }
    .skill-info {
        text-align: center;
        font-size: 0.8em;
    }
    .skill-description {
        font-size: 0.7em;
        color: #BBBBBB;
        margin-top: 0;
    }
    .pip-container {
        margin-top: 2px;
    }
    .pip {
        display: inline-block;
        width: 8px;
        height: 8px;
        margin-right: 2px;
        background-color: #444;
        border-radius: 50%;
    }
    .pip.filled {
        background-color: var(--cp-primary);
    }
    
    /* Add role cards */
    .add-role-card {
        background: var(--cp-background);
        padding: 15px;
        border-radius: 5px;
        border: 2px dashed #9C27B0;
        transition: all 0.2s ease;
        cursor: pointer;
        display: flex;
        align-items: center;
        gap: 15px;
        min-height: 60px;
    }
    .add-role-card:hover:not(.role-locked) {
        border-color: var(--cp-primary);
        background: #3e3e3e;
        transform: scale(1.02);
    }
    .add-role-card.role-locked {
        opacity: 0.5;
        cursor: not-allowed;
        border-color: #666;
    }
    .add-role-icon {
        font-size: 2em;
        color: #9C27B0;
        width: 40px;
        text-align: center;
    }
    .add-role-info {
        flex-grow: 1;
    }
    .role-status.available {
        color: #4CAF50;
        font-weight: bold;
    }
    .role-status.locked {
        color: var(--cp-secondary);
        font-weight: bold;
    }
    
    /* Role selection dialog */
    .role-selection-container {
        background-color: #1b1b1b;
        padding: 15px;
        color: #ffffff;
        border: 2px solid #9C27B0;
        border-radius: 5px;
        max-height: 600px;
        overflow-y: auto;
    }
    .role-selection-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
        gap: 10px;
        margin-top: 15px;
    }
    .role-selection-card {
        background: var(--cp-background);
        padding: 15px;
        border-radius: 5px;
        border: 1px solid #9C27B0;
        transition: all 0.2s ease;
        cursor: pointer;
        display: flex;
        align-items: flex-start;
        gap: 15px;
    }
    .role-selection-card:hover {
        transform: scale(1.02);
        box-shadow: 0 0 8px #9C27B0;
        border-color: var(--cp-primary);
    }
    .role-selection-card.selected {
        border: 2px solid #00FF00;
        box-shadow: 0 0 12px #00FF00;
    }
    .role-selection-icon {
        font-size: 2.5em;
        color: #9C27B0;
        width: 50px;
        text-align: center;
        flex-shrink: 0;
    }
    .role-selection-info {
        flex-grow: 1;
    }
    .role-ability-name {
        color: var(--cp-primary);
        font-weight: bold;
        font-style: italic;
    }
    .role-cost {
        color: var(--cp-secondary);
        font-weight: bold;
    }
    .role-description {
        color: #BBBBBB;
        font-size: 0.9em;
        line-height: 1.3;
        margin-top: 5px;
        display: block;
    }
    .selection-message {
        font-size: 1em;
        color: var(--cp-primary);
        text-align: center;
        margin-bottom: 15px;
        font-style: italic;
    }
    .characters-container {
        display: flex;
        flex-direction: column;
        gap: 10px;
    }
    .character-card {
        background: var(--cp-background);
        padding: 15px;
        border-radius: 5px;
        border: 1px solid var(--cp-primary);
        transition: transform 0.2s, box-shadow 0.2s;
        cursor: pointer;
        display: flex;
        align-items: center;
    }
    .character-card:hover {
        transform: scale(1.02);
        box-shadow: 0 0 8px var(--cp-primary);
    }
    .character-card.selected {
        border: 2px solid #00FF00;
        box-shadow: 0 0 12px #00FF00;
    }
    .character-info {
        display: flex;
        align-items: center;
        width: 100%;
    }
    .character-portrait {
        width: 60px;
        height: 60px;
        border-radius: 50%;
        margin-right: 15px;
        border: 2px solid var(--cp-primary);
    }
    .character-details {
        flex-grow: 1;
    }
    .ip-display {
        color: var(--cp-secondary);
        font-weight: bold;
    }
    .selected-indicator {
        color: var(--cp-primary);
        font-weight: bold;
        font-style: italic;
    }
    .selected-token {
        border: 2px solid var(--cp-primary) !important;
        box-shadow: 0 0 8px var(--cp-primary) !important;
    }

    /* ONLY target this specific application by ID */
    #character-levelup.window-app .window-content {
        padding: 0 !important;
    }
    
    /* Application styling - USE OUR OWN CLASSES */
    .cyberpunk-app-wrapper {
        background: #1b1b1b !important;
        color: #ffffff !important;
        padding: 0 !important;
        display: flex !important;
        flex-direction: column !important;
        height: 100% !important;
        overflow: hidden !important;
    }
    
    .cyberpunk-app-content {
        flex: 1 !important;
        overflow-y: auto !important;
        padding: 10px !important;
    }
    
    .cyberpunk-app-footer {
        display: flex !important;
        flex-direction: row !important;
        gap: 6px !important;
        justify-content: center !important;
        align-items: center !important;
        padding: 8px !important;
        background: var(--cp-background) !important;
        border-top: 2px solid var(--cp-primary) !important;
        flex-shrink: 0 !important;
        min-height: 40px !important;
    }
    
    .cyberpunk-app-footer button {
        flex: 1 !important;
        max-width: 140px !important;
        min-width: 90px !important;
        padding: 8px 12px !important;
        background: var(--cp-background) !important;
        color: var(--cp-primary) !important;
        border: 1px solid var(--cp-primary) !important;
        border-radius: 3px !important;
        font-weight: bold !important;
        font-size: 0.8em !important;
        text-transform: uppercase !important;
        letter-spacing: 0.3px !important;
        cursor: pointer !important;
        transition: all 0.2s ease !important;
        font-family: inherit !important;
    }
    
    .cyberpunk-app-footer button:hover {
        background: var(--cp-primary) !important;
        color: #000000 !important;
        border-color: var(--cp-primary) !important;
        transform: scale(1.03) !important;
        box-shadow: 0 0 6px var(--cp-primary) !important;
    }

    .cyberpunk-app-footer button.back-to-top-btn {
        margin-left: auto !important;
        max-width: 50px !important;
        min-width: 50px !important;
        flex: 0 0 50px !important;
        padding: 8px !important;
    }
    
    .cyberpunk-app-footer button.back-to-top-btn i {
        font-size: 1em !important;
        margin: 0 !important;
    }
    
    /* Rest of the CSS styles... */
    .level-up-container {
        background-color: #1b1b1b;
        padding: 5px;
        color: #ffffff;
        width: 100%;
    }
    .ascii-art {
        font-family: monospace;
        font-size: 0.55em;
        color: var(--cp-primary);
        text-align: center;
        margin-bottom: 5px;
        line-height: 1.1;
    }
    .fun-message {
        font-size: .9em;
        color: var(--cp-primary);
        text-align: center;
        margin-bottom: 5px;
        font-style: italic;
    }
    .points-display {
        font-size: 0.9em;
        text-align: center;
        margin-bottom: 10px;
        color: var(--cp-primary);
    }
    
    /* Dialog button spacing fix */
    .dialog .sub-abilities-dialog .dialog-buttons,
    .dialog:has(.character-selection-container) .dialog-buttons,
    .dialog:has(.role-selection-container) .dialog-buttons {
        display: flex !important;
        flex-direction: row !important;
        gap: 6px !important;
        justify-content: center !important;
        align-items: center !important;
        padding: 8px !important;
        margin-top: 15px !important;
        border-top: 2px solid var(--cp-primary) !important;
    }
    
    .dialog .sub-abilities-dialog .dialog-buttons button,
    .dialog:has(.character-selection-container) .dialog-buttons button,
    .dialog:has(.role-selection-container) .dialog-buttons button {
        flex: 1 !important;
        max-width: 120px !important;
        min-width: 70px !important;
        padding: 6px 10px !important;
        background: var(--cp-background) !important;
        color: var(--cp-primary) !important;
        border: 1px solid var(--cp-primary) !important;
        border-radius: 3px !important;
        font-weight: bold !important;
        font-size: 0.7em !important;
        text-transform: uppercase !important;
        letter-spacing: 0.3px !important;
        cursor: pointer !important;
        transition: all 0.2s ease !important;
        font-family: inherit !important;
    }

    .dialog .sub-abilities-dialog .dialog-buttons button:hover,
    .dialog:has(.character-selection-container) .dialog-buttons button:hover,
    .dialog:has(.role-selection-container) .dialog-buttons button:hover {
        background: var(--cp-primary) !important;
        color: #000000 !important;
        border-color: var(--cp-primary) !important;
        transform: scale(1.03) !important;
        box-shadow: 0 0 6px var(--cp-primary) !important;
    }

    /* Sub-abilities dialog styling */
    .sub-abilities-dialog {
        background: #1b1b1b;
        color: #ffffff;
        padding: 15px;
        border: 2px solid var(--cp-primary);
        border-radius: 5px;
    }
    
    .cyberpunk-header {
        text-align: center;
        margin-bottom: 20px;
        padding: 15px;
        background: var(--cp-background);
        border: 1px solid var(--cp-primary);
        border-radius: 5px;
    }
    
    .cyberpunk-art {
        font-family: monospace;
        font-size: 0.8em;
        color: var(--cp-primary);
        margin-bottom: 10px;
        line-height: 1.1;
    }
    
    .cyberpunk-message {
        font-size: 1em;
        color: var(--cp-primary);
        font-style: italic;
        margin: 0;
    }
    
    .sub-abilities-container {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 15px;
        margin-top: 15px;
    }
    
    .sub-ability-card {
        background: var(--cp-background);
        padding: 15px;
        border-radius: 5px;
        border: 1px solid var(--cp-primary);
        transition: all 0.2s ease;
    }
    
    .sub-ability-card:hover {
        box-shadow: 0 0 8px var(--cp-primary);
        transform: scale(1.02);
    }
    
    .sub-ability-icon-container {
        text-align: center;
        margin-bottom: 10px;
    }
    
    .sub-ability-icon {
        font-size: 2em;
        color: var(--cp-secondary);
    }
    
    .sub-ability-info {
        text-align: center;
    }
    
    .sub-ability-info strong {
        color: var(--cp-primary);
        font-size: 1.1em;
        display: block;
        margin-bottom: 8px;
    }
    
    .sub-ability-description {
        font-size: 0.9em;
        color: #ffffff !important;
        margin-bottom: 10px;
        line-height: 1.3;
    }
    
    .increment-controls {
        margin-top: 15px;
        padding-top: 10px;
        border-top: 1px solid rgba(255, 215, 0, 0.3);
    }
    
    .increment-controls label {
        color: var(--cp-primary);
        font-weight: bold;
        font-size: 0.9em;
        display: block;
        margin-bottom: 5px;
    }
    
    .increment-controls input[type="number"] {
        background: var(--cp-background);
        border: 1px solid var(--cp-primary);
        color: var(--cp-primary);
        border-radius: 3px;
        padding: 5px;
        font-weight: bold;
        width: 60px;
        text-align: center;
    }
    
    .increment-controls input[type="number"]:focus {
        outline: none;
        box-shadow: 0 0 5px var(--cp-primary);
        border-color: var(--cp-secondary);
    }
    
    /* Sub-abilities dialog specific button styling */
    .dialog.sub-abilities-dialog .dialog-buttons,
    .dialog:has(.sub-abilities-dialog) .dialog-buttons {
        display: flex !important;
        flex-direction: row !important;
        gap: 6px !important;
        justify-content: center !important;
        align-items: center !important;
        padding: 8px !important;
        margin-top: 15px !important;
        border-top: 2px solid var(--cp-primary) !important;
    }

    .dialog.sub-abilities-dialog .dialog-buttons button,
    .dialog:has(.sub-abilities-dialog) .dialog-buttons button {
        flex: 1 !important;
        min-width: 70px !important;
        padding: 6px 10px !important;
        background: var(--cp-background) !important;
        color: var(--cp-primary) !important;
        border: 1px solid var(--cp-primary) !important;
        border-radius: 3px !important;
        font-weight: bold !important;
        font-size: 0.7em !important;
        text-transform: uppercase !important;
        letter-spacing: 0.3px !important;
        cursor: pointer !important;
        transition: all 0.2s ease !important;
        font-family: inherit !important;
    }

    .dialog.sub-abilities-dialog .dialog-buttons button:hover,
    .dialog:has(.sub-abilities-dialog) .dialog-buttons button:hover {
        background: var(--cp-primary) !important;
        color: #000000 !important;
        border-color: var(--cp-primary) !important;
        transform: scale(1.03) !important;
        box-shadow: 0 0 6px var(--cp-primary) !important;
    }

    /* Search functionality */
    .nav-title-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 8px;
    }

    .search-container {
        position: relative;
        display: flex;
        align-items: center;
    }

    .skill-search-input {
        background: var(--cp-background);
        border: 1px solid var(--cp-primary);
        color: var(--cp-primary);
        border-radius: 3px;
        padding: 6px 30px 6px 10px;
        font-size: 0.8em;
        width: 150px;
        font-family: inherit;
    }

    .skill-search-input:focus {
        outline: none;
        box-shadow: 0 0 5px var(--cp-primary);
        border-color: var(--cp-secondary);
    }

    .skill-search-input::placeholder {
        color: #888;
    }

    .search-icon {
        position: absolute;
        right: 8px;
        color: var(--cp-primary);
        font-size: 0.9em;
    }

    .skill-card.hidden {
        display: none !important;
    }

    /* Character search styling */
    .character-search-container {
        position: relative;
        display: flex;
        align-items: center;
        justify-content: center;
        margin-bottom: 15px;
    }

    .character-search-input {
        background: var(--cp-background);
        border: 1px solid var(--cp-primary);
        color: var(--cp-primary);
        border-radius: 3px;
        padding: 8px 35px 8px 12px;
        font-size: 0.9em;
        width: 250px;
        font-family: inherit;
    }

    .character-search-input:focus {
        outline: none;
        box-shadow: 0 0 5px var(--cp-primary);
        border-color: var(--cp-secondary);
    }

    .character-search-input::placeholder {
        color: #888;
    }

    .character-search-icon {
        position: absolute;
        right: 12px;
        color: var(--cp-primary);
        font-size: 1em;
    }

    .character-header-actions {
        margin-top: 10px;
        text-align: center;
    }

    .header-action-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        padding: 8px 16px;
        background: var(--cp-background) !important;
        border: 1px solid var(--cp-primary) !important;
        border-radius: 3px !important;
        color: var(--cp-primary) !important;
        cursor: pointer;
        transition: all 0.2s ease;
        font-size: 0.8em;
        font-weight: bold !important;
        text-transform: uppercase !important;
        letter-spacing: 0.3px !important;
        font-family: inherit !important;
    }

    .header-action-btn:hover {
        background: var(--cp-primary) !important;
        color: #000000 !important;
        transform: scale(1.03);
        box-shadow: 0 0 6px var(--cp-primary);
    }

    .header-action-btn i {
        font-size: 1em;
    }

    /* Player Comparison Styles */
    .player-comparison-container {
        background: #1b1b1b;
        color: #ffffff;
        padding: 15px;
        border: 2px solid var(--cp-primary);
        border-radius: 5px;
        max-height: 70vh;
        overflow-y: auto;
    }

    .scene-info {
        text-align: center;
        color: var(--cp-secondary);
        font-size: 0.9em;
        margin-top: 5px;
        font-style: italic;
    }

    .comparison-stats {
        margin: 15px 0;
        padding: 10px;
        background: rgba(255, 215, 0, 0.05);
        border: 1px solid rgba(255, 215, 0, 0.2);
        border-radius: 5px;
    }

    .current-player-highlight {
        text-align: center;
    }

    .current-player-highlight h3 {
        color: var(--cp-primary);
        margin-bottom: 8px;
    }

    .current-player-highlight p {
        margin: 4px 0;
        font-size: 0.9em;
    }

    .players-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
        gap: 15px;
        margin-top: 15px;
    }

    .player-comparison-card {
        background: var(--cp-background);
        border: 1px solid var(--cp-primary);
        border-radius: 5px;
        padding: 15px;
        position: relative;
        transition: all 0.2s ease;
    }

    .player-comparison-card:hover {
        transform: scale(1.02);
        box-shadow: 0 0 8px var(--cp-primary);
    }

    .player-comparison-card.current-player {
        border: 2px solid #00FF00;
        box-shadow: 0 0 12px rgba(0, 255, 0, 0.3);
    }

    .player-rank {
        position: absolute;
        top: 10px;
        right: 10px;
        display: flex;
        align-items: center;
        gap: 5px;
        color: var(--cp-primary);
        font-weight: bold;
    }

    .rank-number {
        font-size: 0.9em;
    }

    .player-basic-info {
        display: flex;
        gap: 15px;
        align-items: flex-start;
    }

    .player-portrait {
        width: 60px;
        height: 60px;
        border-radius: 50%;
        border: 2px solid var(--cp-primary);
        flex-shrink: 0;
    }

    .player-details {
        flex-grow: 1;
        padding-right: 40px;
    }

    .player-name {
        color: var(--cp-primary);
        font-size: 1.1em;
        display: block;
        margin-bottom: 8px;
    }

    .detail-row {
        font-size: 0.9em;
        margin-bottom: 3px;
        display: flex;
        justify-content: space-between;
        align-items: center;
    }

    .stat-value {
        color: var(--cp-secondary);
        font-weight: bold;
    }

    .stat-value.specialization {
        color: #9C27B0;
    }

    .hidden-stat {
        color: #666;
        font-style: italic;
    }

    .perception-legend {
        margin-top: 20px;
        padding-top: 15px;
        border-top: 1px solid rgba(255, 215, 0, 0.3);
        font-size: 0.9em;
    }

    .perception-legend h4 {
        color: var(--cp-primary);
        margin-bottom: 10px;
    }

    .perception-legend ul {
        margin: 10px 0;
        padding-left: 20px;
    }

    .perception-legend li {
        margin-bottom: 5px;
        color: #BBBBBB;
    }

    .perception-legend .note {
        margin-top: 10px;
        font-size: 0.8em;
        color: #888;
        text-align: center;
    }
</style>
`;

// Character Level Up Application Class
class CharacterLevelUpApp extends Application {
  constructor(actor, options = {}) {
    super(options);
    this.actor = actor;
    this.improvementPoints = actor.system.improvementPoints?.value || 0;
    this.selectedItems = new Set();
    
    this.costMap = {
      typical: [20, 40, 60, 80, 100, 120, 140, 160, 180, 200],
      difficult: [40, 80, 120, 160, 200, 240, 280, 320, 360, 400],
      roleAbility: [60, 120, 180, 240, 300, 360, 420, 480, 540, 600],
    };

    this.difficultSkills = [
      "Pilot Air Vehicle", "Martial Arts", "Martial Arts (Aikido)", "Martial Arts (Arasaka-te)", "Martial Arts (Arnis)", "Martial Arts (Boxing)", "Martial Arts (Capoeira)", "Martial Arts (Choy Li Fut)", "Martial Arts (Drunken Fist)", "Martial Arts (Gun Fu)",  "Martial Arts (Judo)",  "Martial Arts (Jujutsu)",  "Martial Arts (Karate)",  "Martial Arts (Kendo)",  "Martial Arts (Krav Maga)",  "Martial Arts (Kung Fu)",  "Martial Arts (Kyudo)",  "Martial Arts (Militech Commando Training)",  "Martial Arts (Muay Thai)",  "Martial Arts (Multiarm Melee)",  "Martial Arts (Panzer Faust)",  "Martial Arts (Silat)",  "Martial Arts (Sov-System)",  "Martial Arts (Sumo)",  "Martial Arts (Taekwondo)",  "Martial Arts (Tai Chi)",  "Martial Arts (Thamoc)",  "Martial Arts (Thrash Sambo)",  "Martial Arts (Wrestling)", "Autofire", "Heavy Weapons",
      "Demolitions", "Electronics/Security Tech", "Paramedic",
    ];

    this.roleAbilitiesMapping = {
      exec: "Teamwork",
      fixer: "Operator",
      lawman: "Backup",
      media: "Credibility",
      medtech: "Medicine",
      netrunner: "Interface",
      nomad: "Moto",
      rockerboy: "Charismatic Impact",
      solo: "Combat Awareness",
      tech: "Maker",
    };

    this.initializeData();
    this._addUnlistedActorSkills();
  }

  /**
   * The category lists are hard-coded, so any skill the actor owns that isn't listed
   * (e.g. "Local Expert (Your Home)", renamed in CPR 0.89, or custom/homebrew skills)
   * would be invisible. Append such skills to the category from the skill's own data.
   */
  _addUnlistedActorSkills() {
    const categoryTitles = {
      awarenessskills: "Awareness Skills", bodyskills: "Body Skills",
      controlskills: "Control Skills", educationskills: "Education Skills",
      fightingskills: "Fighting Skills", performanceskills: "Performance Skills",
      rangedweaponskills: "Ranged Weapon Skills", socialskills: "Social Skills",
      techniqueskills: "Technique Skills"
    };
    const known = new Set(Object.values(this.skillCategories).flat());
    for (const skill of this.actor.items) {
      if (skill.type !== "skill" || known.has(skill.name)) continue;
      const title = categoryTitles[String(skill.system?.category).toLowerCase()];
      if (!title || !this.skillCategories[title]) continue;
      this.skillCategories[title].push(skill.name);
      known.add(skill.name);
    }
  }

  static get defaultOptions() {
    return foundry.utils.mergeObject(super.defaultOptions, {
      id: "character-levelup",
      title: "Character Level Up",
      template: null,
      classes: ["cyberpunk-levelup"],
      width: 900,
      height: 700,
      resizable: true,
      scrollY: [".cyberpunk-app-content"]
    });
  }

  initializeData() {
    this.manualDescriptions = {
      Athletics: "Skill for feats of physical agility: climbing, jumping, and running.",
      Concentration: "Mind control: focus, memory, and ignoring distractions.",
      "Conceal/Reveal Object": "Hide and find stashed or hidden items.",
      "Lip Reading": "Decode spoken words through lip movements.",
      Perception: "Detect clues, hidden people, or traps.",
      Tracking: "Follow a trail, track clues left behind.",
      Contortionist: "Bend, twist, and escape from restraints.",
      Dance: "Dance like a pro on any stage.",
      Endurance: "Withstand physical hardship and harsh conditions.",
      "Resist Torture/Drugs": "Survive torture, drugs, and pain.",
      Stealth: "Move unseen, hide, and act discreetly.",
      "Drive Land Vehicle": "Command cars, trucks, and more on land.",
      "Pilot Air Vehicle": "Rule the skies; fly and maneuver aircraft.",
      "Pilot Sea Vehicle": "Captain of the seas; pilot all watercraft.",
      Riding: "Ride trained creatures with control.",
      Accounting: "Numbers and fraud: balance books, make budgets.",
      "Animal Handling": "Control, train, and care for animals.",
      Bureaucracy: "Navigate red tape; get intel, avoid the line.",
      Business: "Supply, demand, sales, and corporate strategy.",
      Composition: "Write lyrics, stories, or articles.",
      Criminology: "Detective work: find clues, decode evidence.",
      Cryptography: "Encrypt, decode, and hide data.",
      Deduction: "See beyond; make leaps from small clues.",
      Education: "Basic knowledge of reading, math, and history.",
      Gamble: "Play the odds, win big in games of chance.",
      Language: "Speak an additional language fluently.",
      "Language (Streetslang)": "Speak streetslang fluently.",
      "Language (Arabic)": "Speak Arabic fluently.",
      "Language (Bengali)": "Speak Bengali fluently.",
      "Language (Berber)": "Speak Berber fluently.",
      "Language (Burmese)": "Speak Burmese fluently.",
      "Language (Cantonese Chinese)": "Speak Cantonese Chinese fluently.",
      "Language (Cree)": "Speak Cree fluently.",
      "Language (Creole)": "Speak Creole fluently.",
      "Language (Dari)": "Speak Dari fluently.",
      "Language (Dutch)": "Speak Dutch fluently.",
      "Language (English)": "Speak English fluently.",
      "Language (Farsi)": "Speak Farsi fluently.",
      "Language (Filipino)": "Speak Filipino fluently.",
      "Language (Finnish)": "Speak Finnish fluently.",
      "Language (French)": "Speak French fluently.",
      "Language (German)": "Speak German fluently.",
      "Language (Guarani)": "Speak Guarani fluently.",
      "Language (Hausa)": "Speak Hausa fluently.",
      "Language (Hawaiian)": "Speak Hawaiian fluently.",
      "Language (Hebrew)": "Speak Hebrew fluently.",
      "Language (Hindi)": "Speak Hindi fluently.",
      "Language (Indonesian)": "Speak Indonesian fluently.",
      "Language (Italian)": "Speak Italian fluently.",
      "Language (Japanese)": "Speak Japanese fluently.",
      "Language (Khmer)": "Speak Khmer fluently.",
      "Language (Korean)": "Speak Korean fluently.",
      "Language (Lingala)": "Speak Lingala fluently.",
      "Language (Malayan)": "Speak Malayan fluently.",
      "Language (Mandarin Chinese)": "Speak Mandarin Chinese fluently.",
      "Language (Maori)": "Speak Maori fluently.",
      "Language (Mayan)": "Speak Mayan fluently.",
      "Language (Mongolian)": "Speak Mongolian fluently.",
      "Language (Navajo)": "Speak Navajo fluently.",
      "Language (Nepali)": "Speak Nepali fluently.",
      "Language (Norwegian)": "Speak Norwegian fluently.",
      "Language (Oromo)": "Speak Oromo fluently.",
      "Language (Pama-Nyungan)": "Speak Pama-Nyungan fluently.",
      "Language (Polish)": "Speak Polish fluently.",
      "Language (Portuguese)": "Speak Portuguese fluently.",
      "Language (Quechua)": "Speak Quechua fluently.",
      "Language (Romanian)": "Speak Romanian fluently.",
      "Language (Russian)": "Speak Russian fluently.",
      "Language (Sinhalese)": "Speak Sinhalese fluently.",
      "Language (Spanish)": "Speak Spanish fluently.",
      "Language (Swahili)": "Speak Swahili fluently.",
      "Language (Swedish)": "Speak Swedish fluently.",
      "Language (Tahitian)": "Speak Tahitian fluently.",
      "Language (Tamil)": "Speak Tamil fluently.",
      "Language (Turkish)": "Speak Turkish fluently.",
      "Language (Twi)": "Speak Twi fluently.",
      "Language (Ukrainian)": "Speak Ukrainian fluently.",
      "Language (Urdu)": "Speak Urdu fluently.",
      "Language (Vietnamese)": "Speak Vietnamese fluently.",
      "Language (Yoruba)": "Speak Yoruba fluently.",
      "Library Search": "Find facts in databases and archives.",
      "Local Expert": "Knowledge of local scenes, people, and secrets.",
      "Local Expert (Your Home)": "Knowledge of local customs, people, and secrets where you grew up.",
      "Local Expert (Badlands)": "Knowledge of local customs, people, and secrets in the Badlands.",
      "Local Expert (Charter Hill)": "Knowledge of local customs, people, and secrets in Charter Hill.",
      "Local Expert (Downtown)": "Knowledge of local customs, people, and secrets in Downtown.",
      "Local Expert (Executive Zone)": "Knowledge of local customs, people, and secrets in the Executive Zone.",
      "Local Expert (Glitch City)": "Knowledge of local customs, people, and secrets in the Glitch City neighborhood.",
      "Local Expert (Heywood Docks)": "Knowledge of local customs, people, and secrets in the Heywood Docks.",
      "Local Expert (Heywood Industrial Zone)": "Knowledge of local customs, people, and secrets in the Heywood Industrial Zone.",
      "Local Expert (Hot Zone)": "Knowledge of local customs, people, and secrets in the Hot Zone.",
      "Local Expert (Kabuki)": "Knowledge of local customs, people, and secrets in Kabuki.",
      "Local Expert (Little China)": "Knowledge of local customs, people, and secrets in Little China.",
      "Local Expert (Little Europe)": "Knowledge of local customs, people, and secrets in Little Europe.",
      "Local Expert (Morro Rock)": "Knowledge of local customs, people, and secrets in Morro Rock.",
      "Local Expert (New Westbrook)": "Knowledge of local customs, people, and secrets in New Westbrook.",
      "Local Expert (NorCal Military Base)": "Knowledge of local customs, people, and secrets in the NorCal Military Base.",
      "Local Expert (North Heywood)": "Knowledge of local customs, people, and secrets in North Heywood.",
      "Local Expert (Old Combat Zone)": "Knowledge of local customs, people, and secrets in the Old Combat Zone.",
      "Local Expert (Old Japantown)": "Knowledge of local customs, people, and secrets in Old Japantown.",
      "Local Expert (Pacifica Playground)": "Knowledge of local customs, people, and secrets in Pacifica Playground.",
      "Local Expert (Port of Night City)": "Knowledge of local customs, people, and secrets in the Port of Night City.",
      "Local Expert (Rancho Coronado)": "Knowledge of local customs, people, and secrets in Rancho Coronado.",
      "Local Expert (Reclamation Zone)": "Knowledge of local customs, people, and secrets in the Reclamation Zone.",
      "Local Expert (Santo Domingo)": "Knowledge of local customs, people, and secrets in Santo Domingo.",
      "Local Expert (South Night City)": "Knowledge of local customs, people, and secrets in South Night City.",
      "Local Expert (The Glen)": "Knowledge of local customs, people, and secrets in The Glen.",
      "Local Expert (University District)": "Knowledge of local customs, people, and secrets in the University District.",
      "Local Expert (Upper Marina)": "Knowledge of local customs, people, and secrets in the Upper Marina.",
      "Local Expert (Watson)": "Knowledge of local customs, people, and secrets in Watson.",
      "Local Expert (Woodland Park)": "Knowledge of local customs, people, and secrets in the Woodland Park neighborhood.",
      Science: "Academia skills; experiment and analyze.",
      "Science (Biology)": "Academia skills; experiment and analyze.",
      "Science (Biotechnology)": "Academia skills; experiment and analyze.",
      "Science (Chemistry)": "Academia skills; experiment and analyze.",
      "Science (Computer Science)": "Academia skills; experiment and analyze.",
      "Science (Cybernetics)": "Academia skills; experiment and analyze.",
      "Science (Economics)": "Academia skills; experiment and analyze.",
      "Science (Forensics)": "Academia skills; experiment and analyze.",
      "Science (Mechanical Engineering)": "Academia skills; experiment and analyze.",
      "Science (Nanotechnology)": "Academia skills; experiment and analyze.",
      "Science (Pharmacology)": "Academia skills; experiment and analyze.",
      "Science (Physics)": "Academia skills; experiment and analyze.",
      "Science (Psychology)": "Academia skills; experiment and analyze.",
      "Science (Robotics)": "Academia skills; experiment and analyze.",
      "Science (Sociology)": "Academia skills; experiment and analyze.",
      Tactics: "Plan and control large-scale combat.",
      "Wilderness Survival": "Survive off the grid in the wilds.",
      Brawling: "Unarmed combat: fists, kicks, and grapples.",
      Evasion: "Dodge melee and ranged attacks.",
      "Martial Arts": "Trained in specific martial arts forms.",
      "Martial Arts (Aikido)": "Trained in Aikido martial arts form.",
      "Martial Arts (Arasaka-te)": "Trained in Arasaka-te martial arts form.",
      "Martial Arts (Arnis)": "Trained in Arnis martial arts form.",
      "Martial Arts (Boxing)": "Trained in Boxing martial arts form.",
      "Martial Arts (Capoeira)": "Trained in Capoeira martial arts form.",
      "Martial Arts (Choy Li Fut)": "Trained in Choi Li Fut martial arts form.",
      "Martial Arts (Drunken Fist)": "Trained in Drunken Fist martial arts form.",
      "Martial Arts (Gun Fu)": "Trained in Gun Fu martial arts form.",
      "Martial Arts (Judo)": "Trained in Judo martial arts form.",
      "Martial Arts (Jujutsu)": "Trained in Jujutsu martial arts form.",
      "Martial Arts (Karate)": "Trained in Karate martial arts form.",
      "Martial Arts (Kendo)": "Trained in Kendo martial arts form.",
      "Martial Arts (Krav Maga)": "Trained in Krav Maga martial arts form.",
      "Martial Arts (Kung Fu)": "Trained in Kung Fu martial arts form.",
      "Martial Arts (Kyudo)": "Trained in Kyudo martial arts form.",
      "Martial Arts (Militech Commando Training)": "Trained in Militech Commando Training martial arts form.",
      "Martial Arts (Muay Thai)": "Trained in Muay Thai martial arts form.",
      "Martial Arts (Multiarm Melee)": "Trained in Multiarm Melee martial arts form.",
      "Martial Arts (Panzer Faust)": "Trained in Panzer Faust martial arts form.",
      "Martial Arts (Silat)": "Trained in Silat martial arts form.",
      "Martial Arts (Sov-System)": "Trained in Sov-System martial arts form.",
      "Martial Arts (Sumo)": "Trained in Sumo martial arts form.",
      "Martial Arts (Taekwondo)": "Trained in Taekwondo martial arts form.",
      "Martial Arts (Tai Chi)": "Trained in Tai Chi martial arts form.",
      "Martial Arts (Thamoc)": "Trained in Thamoc martial arts form.",
      "Martial Arts (Thrash Sambo)": "Trained in Thrash Sambo martial arts form.",
      "Martial Arts (Wrestling)": "Trained in Wrestling martial arts form.",
      "Melee Weapon": "Proficiency with blades, clubs, and more.",
      Acting: "Take on roles, deceive, and influence.",
      "Play Instrument": "Master any instrument, from guitar to violin.",
      "Play Instrument (Drums)": "Master any instrument, from guitar to violin.",
      "Play Instrument (Guitar)": "Master any instrument, from guitar to violin.",
      "Play Instrument (Harmonica)": "Master any instrument, from guitar to violin.",
      "Play Instrument (Harp)": "Master any instrument, from guitar to violin.",
      "Play Instrument (Piano)": "Master any instrument, from guitar to violin.",
      "Play Instrument (Saxophone)": "Master any instrument, from guitar to violin.",
      "Play Instrument (Singing)": "Master any instrument, from guitar to violin.",
      "Play Instrument (Synthesizer)": "Master any instrument, from guitar to violin.",
      "Play Instrument (Theramin)": "Master any instrument, from guitar to violin.",
      "Play Instrument (Turntable)": "Master any instrument, from guitar to violin.",
      "Play Instrument (Violin)": "Master any instrument, from guitar to violin.",
      Archery: "Precision with bow-and-arrow weaponry.",
      Autofire: "Keep automatic fire on target.",
      Handgun: "Expert with pistols and small firearms.",
      "Heavy Weapons": "Control large weapons like rockets.",
      "Shoulder Arms": "Handle rifles, shotguns, and shoulder-fired weapons.",
      Bribery: "Know when, who, and how much to bribe.",
      Conversation: "Extract info without raising suspicion.",
      "Human Perception": "Read expressions and body language.",
      Interrogation: "Get answers, willingly or otherwise.",
      Persuasion: "Convince, sway, and influence.",
      "Personal Grooming": "Look your best, influence perceptions.",
      Streetwise: "Find contraband and survive the streets.",
      Trading: "Make deals, barter, and haggle.",
      "Wardrobe & Style": "Dress to impress or blend in.",
      "Air Vehicle Tech": "Fix and maintain flying machines.",
      "Basic Tech": "Repair basic tech, electronics, and mechanics.",
      Cybertech: "Diagnose and repair cyberware.",
      Demolitions: "Set explosives and avoid traps.",
      "Electronics/Security Tech": "Crack, install, or disable complex systems.",
      "First Aid": "Stabilize the wounded; stop the bleeding.",
      Forgery: "Create and detect counterfeit documents.",
      "Land Vehicle Tech": "Repair ground-based vehicles.",
      "Paint/Draw/Sculpt": "Create visual art at a professional level.",
      Paramedic: "Advanced care for critical injuries.",
      "Photography/Film": "Capture images, film, and braindances.",
      "Pick Lock": "Bypass locks and get access.",
      "Pick Pocket": "Steal from others, unseen.",
      "Sea Vehicle Tech": "Maintain watercraft, from boats to subs.",
      Weaponstech: "Maintain, repair, and upgrade weapons.",
      "Charismatic Impact": "Rockerboys sway others with sheer presence.",
      "Damage Deflection": "Roll with hits to reduce damage.",
      "Fumble Recovery": "Recover from failed attacks, unfazed.",
      "Initiative Reaction": "Quick reflexes add speed in combat.",
      "Precision Attack": "Aim with accuracy, improving hit chances.",
      "Spot Weakness": "Find weak points, increase damage.",
      "Threat Detection": "Heightened awareness boosts perception.",
      Interface: "Netrunners use Interface to hack and control.",
      Credibility: "The Media's influence grows with their reach.",
      Moto: "Nomads excel in vehicles and combat tactics.",
      "Field Expertise": "Repair anything in-field, any time.",
      "Upgrade Expertise": "Upgrade gear for enhanced performance.",
      "Fabrication Expertise": "Create items from raw materials.",
      "Invention Expertise": "Design and invent new tech.",
      Surgery: "Operate on severe injuries and install cyberware.",
      "Medical Tech (Cryosystem Operation)": "Operate cryotech to preserve lives.",
      "Medical Tech (Pharmaceuticals)": "Synthesize meds from raw materials.",
      "Medical Tech": "Perform medical treatments and surgeries.",
      Teamwork: "Build a team to achieve corporate goals.",
      Backup: "Lawmen summon reinforcements on demand.",
      "Combat Awareness": "Assess threats and optimize tactics.",
      Medicine: "Medtechs treat wounds and save lives.",
      Maker: "Create, repair, and innovate tech.",
      Operator: "Fixers connect and navigate the black market.",
    };

    this.uniqueIcons = {
      Athletics: "fas fa-running",
      Concentration: "fas fa-brain",
      "Conceal/Reveal Object": "fas fa-eye-slash",
      "Lip Reading": "fas fa-lips",
      Perception: "fas fa-eye",
      Tracking: "fas fa-shoe-prints",
      Contortionist: "fas fa-child",
      Dance: "fas fa-music",
      Endurance: "fas fa-heartbeat",
      "Resist Torture/Drugs": "fas fa-syringe",
      Stealth: "fas fa-user-secret",
      "Drive Land Vehicle": "fas fa-car",
      "Pilot Air Vehicle": "fas fa-plane",
      "Pilot Sea Vehicle": "fas fa-ship",
      Riding: "fas fa-horse",
      Accounting: "fas fa-calculator",
      "Animal Handling": "fas fa-paw",
      Bureaucracy: "fas fa-building",
      Business: "fas fa-chart-line",
      Composition: "fas fa-pencil-alt",
      Criminology: "fas fa-search",
      Cryptography: "fas fa-lock",
      Deduction: "fas fa-lightbulb",
      Education: "fas fa-book",
      Gamble: "fas fa-dice",
      Language: "fas fa-globe",
      "Library Search": "fas fa-search",
      "Local Expert": "fas fa-map-marker-alt",
      "Local Expert (Your Home)": "fas fa-map-marker-alt",
      "Local Expert (Badlands)": "fas fa-map-marker-alt",
      "Local Expert (Charter Hill)": "fas fa-map-marker-alt",
      "Local Expert (Downtown)": "fas fa-map-marker-alt",
      "Local Expert (Executive Zone)": "fas fa-map-marker-alt",
      "Local Expert (Glitch City)": "fas fa-map-marker-alt",
      "Local Expert (Heywood Docks)": "fas fa-map-marker-alt",
      "Local Expert (Heywood Industrial Zone)": "fas fa-map-marker-alt",
      "Local Expert (Hot Zone)": "fas fa-map-marker-alt",
      "Local Expert (Kabuki)": "fas fa-map-marker-alt",
      "Local Expert (Little China)": "fas fa-map-marker-alt",
      "Local Expert (Little Europe)": "fas fa-map-marker-alt",
      "Local Expert (Morro Rock)": "fas fa-map-marker-alt",
      "Local Expert (New Westbrook)": "fas fa-map-marker-alt",
      "Local Expert (NorCal Military Base)": "fas fa-map-marker-alt",
      "Local Expert (North Heywood)": "fas fa-map-marker-alt",
      "Local Expert (Old Combat Zone)": "fas fa-map-marker-alt",
      "Local Expert (Old Japantown)": "fas fa-map-marker-alt",
      "Local Expert (Pacifica Playground)": "fas fa-map-marker-alt",
      "Local Expert (Port of Night City)": "fas fa-map-marker-alt",
      "Local Expert (Rancho Coronado)": "fas fa-map-marker-alt",
      "Local Expert (Reclamation Zone)": "fas fa-map-marker-alt",
      "Local Expert (Santo Domingo)": "fas fa-map-marker-alt",
      "Local Expert (South Night City)": "fas fa-map-marker-alt",
      "Local Expert (The Glen)": "fas fa-map-marker-alt",
      "Local Expert (University District)": "fas fa-map-marker-alt",
      "Local Expert (Upper Marina)": "fas fa-map-marker-alt",
      "Local Expert (Watson)": "fas fa-map-marker-alt",
      "Local Expert (Woodland Park)": "fas fa-map-marker-alt",
      Science: "fas fa-flask",
      "Science (Biology)": "fas fa-flask",
      "Science (Biotechnology)": "fas fa-flask",
      "Science (Chemistry)": "fas fa-flask",
      "Science (Computer Science)": "fas fa-flask",
      "Science (Cybernetics)": "fas fa-flask",
      "Science (Economics)": "fas fa-flask",
      "Science (Forensics)": "fas fa-flask",
      "Science (Mechanical Engineering)": "fas fa-flask",
      "Science (Nanotechnology)": "fas fa-flask",
      "Science (Pharmacology)": "fas fa-flask",
      "Science (Physics)": "fas fa-flask",
      "Science (Psychology)": "fas fa-flask",
      "Science (Robotics)": "fas fa-flask",
      "Science (Sociology)": "fas fa-flask",
      Tactics: "fas fa-chess",
      "Wilderness Survival": "fas fa-tree",
      Brawling: "fas fa-hand-rock",
      Evasion: "fas fa-person-running",
      "Martial Arts": "fas fa-fist-raised",
      "Martial Arts (Aikido)": "fas fa-fist-raised",
      "Martial Arts (Arasaka-te)": "fas fa-fist-raised",
      "Martial Arts (Arnis)": "fas fa-fist-raised",
      "Martial Arts (Boxing)": "fas fa-fist-raised",
      "Martial Arts (Capoeira)": "fas fa-fist-raised",
      "Martial Arts (Choy Li Fut)": "fas fa-fist-raised",
      "Martial Arts (Drunken Fist)": "fas fa-fist-raised",
      "Martial Arts (Gun Fu)": "fas fa-fist-raised",
      "Martial Arts (Judo)": "fas fa-fist-raised",
      "Martial Arts (Jujutsu)": "fas fa-fist-raised",
      "Martial Arts (Karate)": "fas fa-fist-raised",
      "Martial Arts (Kendo)": "fas fa-fist-raised",
      "Martial Arts (Krav Maga)": "fas fa-fist-raised",
      "Martial Arts (Kung Fu)": "fas fa-fist-raised",
      "Martial Arts (Kyudo)": "fas fa-fist-raised",
      "Martial Arts (Militech Commando Training)": "fas fa-fist-raised",
      "Martial Arts (Muay Thai)": "fas fa-fist-raised",
      "Martial Arts (Multiarm Melee)": "fas fa-fist-raised",
      "Martial Arts (Panzer Faust)": "fas fa-fist-raised",
      "Martial Arts (Silat)": "fas fa-fist-raised",
      "Martial Arts (Sov-System)": "fas fa-fist-raised",
      "Martial Arts (Sumo)": "fas fa-fist-raised",
      "Martial Arts (Taekwondo)": "fas fa-fist-raised",
      "Martial Arts (Tai Chi)": "fas fa-fist-raised",
      "Martial Arts (Thamoc)": "fas fa-fist-raised",
      "Martial Arts (Thrash Sambo)": "fas fa-fist-raised",
      "Martial Arts (Wrestling)": "fas fa-fist-raised",
      "Melee Weapon": "fas fa-gavel",
      Acting: "fas fa-theater-masks",
      "Play Instrument": "fas fa-guitar",
      "Play Instrument (Drums)": "fas fa-guitar",
      "Play Instrument (Guitar)": "fas fa-guitar",
      "Play Instrument (Harmonica)": "fas fa-guitar",
      "Play Instrument (Harp)": "fas fa-guitar",
      "Play Instrument (Piano)": "fas fa-guitar",
      "Play Instrument (Saxophone)": "fas fa-guitar",
      "Play Instrument (Singing)": "fas fa-guitar",
      "Play Instrument (Synthesizer)": "fas fa-guitar",
      "Play Instrument (Theramin)": "fas fa-guitar",
      "Play Instrument (Turntable)": "fas fa-guitar",
      "Play Instrument (Violin)": "fas fa-guitar",
      Archery: "fas fa-bullseye",
      Autofire: "fas fa-fire-alt",
      Handgun: "fas fa-hand-point-right",
      "Heavy Weapons": "fas fa-bomb",
      "Shoulder Arms": "fas fa-crosshairs",
      Bribery: "fas fa-money-bill-wave",
      Conversation: "fas fa-comments",
      "Human Perception": "fas fa-user-check",
      Interrogation: "fas fa-gavel",
      Persuasion: "fas fa-handshake",
      "Personal Grooming": "fas fa-spa",
      Streetwise: "fas fa-street-view",
      Trading: "fas fa-exchange-alt",
      "Language (Streetslang)": "fas fa-comments",
      "Language (Arabic)": "fas fa-globe",
      "Language (Bengali)": "fas fa-globe",
      "Language (Berber)": "fas fa-globe",
      "Language (Burmese)": "fas fa-globe",
      "Language (Cantonese Chinese)": "fas fa-globe",
      "Language (Cree)": "fas fa-globe",
      "Language (Creole)": "fas fa-globe",
      "Language (Dari)": "fas fa-globe",
      "Language (Dutch)": "fas fa-globe",
      "Language (English)": "fas fa-globe",
      "Language (Farsi)": "fas fa-globe",
      "Language (Filipino)": "fas fa-globe",
      "Language (Finnish)": "fas fa-globe",
      "Language (French)": "fas fa-globe",
      "Language (German)": "fas fa-globe",
      "Language (Guarani)": "fas fa-globe",
      "Language (Hausa)": "fas fa-globe",
      "Language (Hawaiian)": "fas fa-globe",
      "Language (Hebrew)": "fas fa-globe",
      "Language (Hindi)": "fas fa-globe",
      "Language (Indonesian)": "fas fa-globe",
      "Language (Italian)": "fas fa-globe",
      "Language (Japanese)": "fas fa-globe",
      "Language (Khmer)": "fas fa-globe",
      "Language (Korean)": "fas fa-globe",
      "Language (Lingala)": "fas fa-globe",
      "Language (Malayan)": "fas fa-globe",
      "Language (Mandarin Chinese)": "fas fa-globe",
      "Language (Maori)": "fas fa-globe",
      "Language (Mayan)": "fas fa-globe",
      "Language (Mongolian)": "fas fa-globe",
      "Language (Navajo)": "fas fa-globe",
      "Language (Nepali)": "fas fa-globe",
      "Language (Norwegian)": "fas fa-globe",
      "Language (Oromo)": "fas fa-globe",
      "Language (Pama-Nyungan)": "fas fa-globe",
      "Language (Polish)": "fas fa-globe",
      "Language (Portuguese)": "fas fa-globe",
      "Language (Quechua)": "fas fa-globe",
      "Language (Romanian)": "fas fa-globe",
      "Language (Russian)": "fas fa-globe",
      "Language (Sinhalese)": "fas fa-globe",
      "Language (Spanish)": "fas fa-globe",
      "Language (Swahili)": "fas fa-globe",
      "Language (Swedish)": "fas fa-globe",
      "Language (Tahitian)": "fas fa-globe",
      "Language (Tamil)": "fas fa-globe",
      "Language (Turkish)": "fas fa-globe",
      "Language (Twi)": "fas fa-globe",
      "Language (Ukrainian)": "fas fa-globe",
      "Language (Urdu)": "fas fa-globe",
      "Language (Vietnamese)": "fas fa-globe",
      "Language (Yoruba)": "fas fa-globe",
      "Wardrobe & Style": "fas fa-tshirt",
      "Air Vehicle Tech": "fas fa-wrench",
      "Basic Tech": "fas fa-cogs",
      Cybertech: "fas fa-microchip",
      Demolitions: "fas fa-explosion",
      "Electronics/Security Tech": "fas fa-laptop-code",
      "First Aid": "fas fa-first-aid",
      Forgery: "fas fa-file-signature",
      "Land Vehicle Tech": "fas fa-tools",
      "Paint/Draw/Sculpt": "fas fa-palette",
      Paramedic: "fas fa-ambulance",
      "Photography/Film": "fas fa-camera",
      "Pick Lock": "fas fa-key",
      "Pick Pocket": "fas fa-hand-holding",
      "Sea Vehicle Tech": "fas fa-anchor",
      Weaponstech: "fas fa-crosshairs",
      "Charismatic Impact": "fas fa-microphone-alt",
      "Damage Deflection": "fas fa-shield-alt",
      "Fumble Recovery": "fas fa-undo-alt",
      "Initiative Reaction": "fas fa-bolt",
      "Precision Attack": "fas fa-bullseye",
      "Spot Weakness": "fas fa-crosshairs",
      "Threat Detection": "fas fa-exclamation-circle",
      Interface: "fas fa-network-wired",
      Credibility: "fas fa-bullhorn",
      Moto: "fas fa-motorcycle",
      "Field Expertise": "fas fa-hard-hat",
      "Upgrade Expertise": "fas fa-arrow-circle-up",
      "Fabrication Expertise": "fas fa-hammer",
      "Invention Expertise": "fas fa-lightbulb",
      Surgery: "fas fa-user-md",
      "Medical Tech (Cryosystem Operation)": "fas fa-thermometer-half",
      "Medical Tech (Pharmaceuticals)": "fas fa-pills",
      "Medical Tech": "fas fa-stethoscope",
      Teamwork: "fas fa-users",
      Backup: "fas fa-shield-alt",
      "Combat Awareness": "fas fa-crosshairs",
      Medicine: "fas fa-first-aid",
      Maker: "fas fa-tools",
      Operator: "fas fa-briefcase",
    };

    this.skillCategories = {
      "Awareness Skills": ["Conceal/Reveal Object", "Concentration", "Lip Reading", "Perception", "Tracking"],
      "Body Skills": ["Athletics", "Contortionist", "Dance", "Endurance", "Resist Torture/Drugs", "Stealth"],
      "Control Skills": ["Drive Land Vehicle", "Pilot Air Vehicle", "Pilot Sea Vehicle", "Riding"],
      "Education Skills": ["Accounting", "Animal Handling", "Bureaucracy", "Business", "Composition", "Criminology", "Cryptography", "Deduction", "Education", "Gamble", "Language(s)", "Language (Streetslang)", "Language (Arabic)", "Language (Bengali)", "Language (Berber)", "Language (Burmese)", "Language (Cantonese Chinese)", "Language (Cree)", "Language (Creole)", "Language (Dari)", "Language (Dutch)", "Language (English)", "Language (Farsi)", "Language (Filipino)", "Language (Finnish)", "Language (French)", "Language (German)", "Language (Guarani)", "Language (Hausa)", "Language (Hawaiian)", "Language (Hebrew)", "Language (Hindi)", "Language (Indonesian)", "Language (Italian)", "Language (Japanese)", "Language (Khmer)", "Language (Korean)", "Language (Lingala)", "Language (Malayan)", "Language (Mandarin Chinese)", "Language (Maori)", "Language (Mayan)", "Language (Mongolian)", "Language (Navajo)", "Language (Nepali)", "Language (Norwegian)", "Language (Oromo)", "Language (Pama-Nyungan)", "Language (Polish)", "Language (Portuguese)", "Language (Quechua)", "Language (Romanian)", "Language (Russian)", "Language (Sinhalese)", "Language (Spanish)", "Language (Swahili)", "Language (Swedish)", "Language (Tahitian)", "Language (Tamil)", "Language (Turkish)", "Language (Twi)", "Language (Ukrainian)", "Language (Urdu)", "Language (Vietnamese)", "Language (Yoruba)", "Library Search", "Local Expert", "Local Expert (Badlands)", "Local Expert (Charter Hill)",  "Local Expert (Downtown)",  "Local Expert (Executive Zone)",  "Local Expert (Glitch City)",  "Local Expert (Heywood Docks)",  "Local Expert (Heywood Industrial Zone)",  "Local Expert (Hot Zone)",  "Local Expert (Kabuki)",  "Local Expert (Little China)",  "Local Expert (Little Europe)",  "Local Expert (Morro Rock)",  "Local Expert (New Westbrook)",  "Local Expert (NorCal Military Base)",  "Local Expert (North Heywood)",   "Local Expert (Old Combat Zone)",   "Local Expert (Old Japantown)",   "Local Expert (Pacifica Playground)",   "Local Expert (Port of Night City)",   "Local Expert (Rancho Coronado)",   "Local Expert (Reclamation Zone)",   "Local Expert (Santo Domingo)",   "Local Expert (South Night City)",   "Local Expert (The Glen)",   "Local Expert (University District)",   "Local Expert (Upper Marina)",   "Local Expert (Watson)",   "Local Expert (Woodland Park)", "Science", "Science(Biology)", "Science (Biotechnology)", "Science (Chemistry)", "Science (Computer Science)", "Science (Cybernetics)", "Science (Economics)", "Science (Forensics)", "Science (Mechanical Engineering)", "Science (Nanotechnology)", "Science (Pharmacology)", "Science (Physics)", "Science (Psychology)", "Science (Robotics)", "Science (Sociology)", "Tactics", "Wilderness Survival"],
      "Fighting Skills": ["Brawling", "Evasion", "Martial Arts", "Martial Arts (Aikido)", "Martial Arts (Arasaka-te)",  "Martial Arts (Arnis)",  "Martial Arts (Boxing)",  "Martial Arts (Capoeira)",  "Martial Arts (Choy Li Fut)",  "Martial Arts (Drunken Fist)", "Martial Arts (Gun Fu)", "Martial Arts (Judo)", "Martial Arts (Jujutsu)", "Martial Arts (Karate)", "Martial Arts (Kendo)",  "Martial Arts (Kyudo)",  "Martial Arts (Militech Commando Training)",  "Martial Arts (Muay Thai)",  "Martial Arts (Multiarm Melee)",  "Martial Arts (Panzer Faust)",  "Martial Arts (Silat)",  "Martial Arts (Sov-System)",  "Martial Arts (Sumo)", "Martial Arts (Taekwondo)", "Martial Arts (Tai Chi)",  "Martial Arts (Thamoc)",  "Martial Arts (Thrash Sambo)",  "Martial Arts (Wrestling)", "Melee Weapon"],
      "Performance Skills": ["Acting", "Play Instrument", "Play Instrument (Drums)", "Play Instrument (Guitar)", "Play Instrument (Harmonica)", "Play Instrument (Harp)", "Play Instrument (Piano)", "Play Instrument (Saxophone)", "Play Instrument (Singing)", "Play Instrument (Synthesizer)", "Play Instrument (Theramin)", "Play Instrument (Turntable)", "Play Instrument (Violin)"],
      "Ranged Weapon Skills": ["Archery", "Autofire", "Handgun", "Heavy Weapons", "Shoulder Arms"],
      "Social Skills": ["Bribery", "Conversation", "Human Perception", "Interrogation", "Personal Grooming", "Persuasion", "Streetwise", "Trading", "Wardrobe & Style"],
      "Technique Skills": ["Air Vehicle Tech", "Basic Tech", "Cybertech", "Demolitions", "Electronics/Security Tech", "First Aid", "Forgery", "Land Vehicle Tech", "Paint/Draw/Sculpt", "Paramedic", "Photography/Film", "Pick Lock", "Pick Pocket", "Sea Vehicle Tech", "Weaponstech"],
    };

    this.availableRoles = [
      { name: "exec", displayName: "Exec", ability: "Teamwork" },
      { name: "fixer", displayName: "Fixer", ability: "Operator" },
      { name: "lawman", displayName: "Lawman", ability: "Backup" },
      { name: "media", displayName: "Media", ability: "Credibility" },
      { name: "medtech", displayName: "Medtech", ability: "Medicine" },
      { name: "netrunner", displayName: "Netrunner", ability: "Interface" },
      { name: "nomad", displayName: "Nomad", ability: "Moto" },
      { name: "rockerboy", displayName: "Rockerboy", ability: "Charismatic Impact" },
      { name: "solo", displayName: "Solo", ability: "Combat Awareness" },
      { name: "tech", displayName: "Tech", ability: "Maker" }
    ];

    // Maker (Tech) allocatable abilities
    this.makerAllocatableNames = [
      "Field Expertise",
      "Upgrade Expertise",
      "Fabrication Expertise",
      "Invention Expertise"
    ];

    // Medicine role allocatable abilities whitelist
    this.medicineAllocatableNames = [
      "Medical Tech (Cryosystem Operation)",
      "Medical Tech (Pharmaceuticals)",
      "Surgery"
    ];
  }

  getData() {
    const skills = this.actor.items.filter((item) => item.type === "skill");
    const roles = this.actor.items.filter((item) => item.type === "role");

    let totalSkillsPurchased = 0;
    skills.forEach(skill => { totalSkillsPurchased += skill.system.level || 0; });
    roles.forEach(role => { totalSkillsPurchased += role.system?.rank || role.system?.value || 0; });
    
    let totalIPSpent = 0;
    skills.forEach(skill => {
      const level = skill.system.level || 0;
      if (level > 0) {
        const isDifficult = this.difficultSkills.includes(skill.name);
        const costs = isDifficult ? this.costMap.difficult : this.costMap.typical;
        for (let i = 0; i < level; i++) { totalIPSpent += costs[i] || 0; }
      }
    });
    roles.forEach(role => {
      const rank = role.system?.rank || role.system?.value || 0;
      if (rank > 0) {
        for (let i = 0; i < rank; i++) { totalIPSpent += this.costMap.roleAbility[i] || 0; }
      }
    });
    
    const characterLevel = Math.floor(totalIPSpent / CharacterLevelUpApp.IP_PER_LEVEL) + 1;
    const currentLevelProgress = totalIPSpent - ((characterLevel - 1) * CharacterLevelUpApp.IP_PER_LEVEL);
    const progressPercent = (currentLevelProgress / CharacterLevelUpApp.IP_PER_LEVEL) * 100;
    
    const skillCategoryTotals = {};
    Object.keys(this.skillCategories).forEach(category => {
      let categoryTotal = 0;
      let categoryCount = 0;
      let categoryRank5PlusCount = 0;
      this.skillCategories[category].forEach(skillName => {
        const skill = skills.find(s => s.name === skillName);
        if (skill) {
          const level = skill.system.level || 0;
          categoryTotal += level;
          // Only count skills actually invested in (level > 0). CPR sheets carry
          // zero-level placeholder items (e.g. the generic "Martial Arts" entry
          // alongside a purchased "Martial Arts (Gun Fu)"), which previously
          // inflated categoryCount and silently deflated the average below.
          if (level > 0) {
            categoryCount++;
            if (level >= 5) { categoryRank5PlusCount++; }
          }
        }
      });
      skillCategoryTotals[category] = {
        total: categoryTotal,
        count: categoryCount,
        average: categoryCount > 0 ? (categoryTotal / categoryCount).toFixed(1) : 0,
        rank5PlusCount: categoryRank5PlusCount
      };
    });
    
    // Specialization = category with the most skills at Rank 5+ ("professional" per
    // the IP Value calibration), not raw point sum. Raw sum previously favored
    // categories with many broadly-useful skills (Social) over categories with fewer,
    // deeply-invested skills (Fighting) even when the latter better represents the
    // character's actual focus. Ties break on average rank among owned skills in
    // the category.
    let topSpecialization = { name: "Generalist", score: 0, average: 0 };
    Object.keys(skillCategoryTotals).forEach(category => {
      const catData = skillCategoryTotals[category];
      const catAverage = parseFloat(catData.average) || 0;
      const isBetter = catData.rank5PlusCount > topSpecialization.score
        || (catData.rank5PlusCount === topSpecialization.score && catData.rank5PlusCount > 0 && catAverage > topSpecialization.average);
      if (isBetter) {
        topSpecialization = { name: category.replace(" Skills", ""), score: catData.rank5PlusCount, average: catAverage };
      }
    });
    
    let threatLevel = 0;
    const combatSkills = ["Brawling", "Evasion", "Martial Arts", "Martial Arts (Aikido)", "Martial Arts (Arasaka-te)", "Martial Arts (Arnis)", "Martial Arts (Boxing)", "Martial Arts (Capoeira)", "Martial Arts (Choy Li Fut)", "Martial Arts (Drunken Fist)", "Martial Arts (Gun Fu)", "Martial Arts (Judo)", "Martial Arts (Jujutsu)", "Martial Arts (Karate)", "Martial Arts (Kendo)", "Martial Arts (Krav Maga)", "Martial Arts (Kung Fu)", "Martial Arts (Kyudo)", "Martial Arts (Militech Commando Training)", "Martial Arts (Muay Thai)", "Martial Arts (Multiarm Melee)", "Martial Arts (Panzer Faust)", "Martial Arts (Silat)", "Martial Arts (Sov-System)", "Martial Arts (Sumo)", "Martial Arts (Taekwondo)",  "Martial Arts (Tai Chi)", "Martial Arts (Thamoc)", "Martial Arts (Thrash Sambo)", "Martial Arts (Wrestling)", "Melee Weapon", "Archery", "Autofire", "Handgun", "Heavy Weapons", "Shoulder Arms"];
    // Combat threat is weighted by Skill Base (STAT + Skill), not raw skill level --
    // the STAT is what the roll actually uses (CRB p.130-131), and omitting it hid
    // characters with a high relevant STAT and modest skill investment.
    let peakCombatBase = 0;
    combatSkills.forEach(skillName => {
      const skill = skills.find(s => s.name === skillName);
      if (skill) {
        const level = skill.system.level || 0;
        if (level > 0) {
          const statKey = skill.system.stat;
          const statValue = (statKey && this.actor.system.stats[statKey]) ? (this.actor.system.stats[statKey].value || 0) : 0;
          const base = statValue + level;
          threatLevel += base;
          if (base > peakCombatBase) { peakCombatBase = base; }
        }
      }
    });
    // Peak-skill mastery spike: a raw sum dilutes a genuine outlier (e.g. one
    // Base-15 sniper skill) against a character's otherwise-modest combat skills.
    // This rewards exceptional individual mastery on top of the summed base.
    if (peakCombatBase >= 18) { threatLevel += 25; }
    else if (peakCombatBase >= 14) { threatLevel += 15; }
    else if (peakCombatBase >= 10) { threatLevel += 5; }
    roles.forEach(role => {
      const rank = role.system?.rank || role.system?.value || 0;
      const roleName = role.name.toLowerCase();
      if (roleName === "solo") threatLevel += rank * 10;
      else if (roleName === "lawman") threatLevel += rank * 6;
      else if (roleName === "netrunner") threatLevel += CharacterLevelUpApp.INTERFACE_THREAT[Math.min(rank, 10) - 1] || 0;
      else if (roleName === "nomad") threatLevel += rank * 4;
      else threatLevel += rank * 2;
    });
    // REF 8+ unlocks dodging Ranged Attacks (and Autofire) using DEX+Evasion instead
    // of the range-based DV table -- a major defensive threat multiplier (CRB p.172-173).
    const refValue = this.actor.system.stats?.ref?.value || 0;
    if (refValue >= 8) { threatLevel += 10; }
    // BODY above the normal human max of 8 (Linear Frame cyberware, CRB/CEMK p.116-117)
    // grants escalating physical threat.
    const bodyValue = this.actor.system.stats?.body?.value || 0;
    if (bodyValue >= 16) { threatLevel += 10; }
    else if (bodyValue >= 15) { threatLevel += 8; }
    else if (bodyValue >= 14) { threatLevel += 6; }
    else if (bodyValue >= 11) { threatLevel += 5; }
    else if (bodyValue >= 9) { threatLevel += 3; }
    
    let threatCategory = "MINIMAL"; let threatColor = "#4CAF50";
    if (threatLevel >= 300) { threatCategory = "ADAM SMASHER"; threatColor = "#B71C1C"; }
    else if (threatLevel >= 100) { threatCategory = "EXTREME"; threatColor = "#FF9800"; }
    else if (threatLevel >= 80) { threatCategory = "SEVERE"; threatColor = "#F44336"; }
    else if (threatLevel >= 60) { threatCategory = "HIGH"; threatColor = "#E91E63"; }
    else if (threatLevel >= 40) { threatCategory = "MODERATE"; threatColor = "#9C27B0"; }
    else if (threatLevel >= 20) { threatCategory = "LOW"; threatColor = "var(--cp-primary)"; }

    let highestSkill = { name: "None", level: 0 };
    skills.forEach(skill => { const level = skill.system.level || 0; if (level > highestSkill.level) { highestSkill = { name: skill.name, level: level }; } });

    let expertSkillsCount = 0;
    skills.forEach(skill => { if ((skill.system.level || 0) >= 6) { expertSkillsCount++; } });
    roles.forEach(role => { if ((role.system?.rank || role.system?.value || 0) >= 6) { expertSkillsCount++; } });
    
    const reputation = this.actor.system.reputation?.value || 0;
    const reputationTier = CharacterLevelUpApp.REPUTATION_RANKS[Math.max(0, Math.min(10, reputation))] || CharacterLevelUpApp.REPUTATION_RANKS[0];
    const rankTitle = reputationTier.title;
    const rankIcon = reputationTier.icon;

    return { actor: this.actor, skills, roles, improvementPoints: this.improvementPoints, totalSkills: totalSkillsPurchased, totalIPSpent, characterLevel, currentLevelProgress, progressPercent, skillCategoryTotals, topSpecialization, threatLevel, threatCategory, threatColor, rankTitle, rankIcon, reputation, highestSkill, expertSkillsCount };
  }

  get template() { return null; }

  async _renderInner() {
    const data = this.getData();
    return $(this._generateHTML(data));
  }

  _generateHTML(data) {
    const skillOptions = this._generateSkillOptions(data.skills);
    const abilityOptions = this._generateAbilityOptions(data.roles);
    
    return `
      ${style}
      <div class="cyberpunk-app-wrapper">
        <div class="cyberpunk-app-content">
          <div class="level-up-container">
            <pre class="ascii-art">
        ██╗     ███████╗██╗   ██╗███████╗██╗         ██╗   ██╗██████╗ 
        ██║     ██╔════╝██║   ██║██╔════╝██║         ██║   ██║██╔══██╗
        ██║     █████╗  ██║   ██║█████╗  ██║         ██║   ██║██████╔╝
        ██║     ██╔══╝  ██║   ██║██╔══╝  ██║         ██║   ██║██╔═══╝ 
        ███████╗███████╗╚██████╔╝███████╗╚██████╗    ╚██████╔╝██║     
        ╚══════╝╚══════╝ ╚═════╝ ╚══════╝ ╚═════╝     ╚═════╝ ╚═╝     
            </pre>
            <p class="fun-message">"Upgrade your systems. Burn the points, build your legend."</p>
            ${this._generateCharacterHeader(data)}
            <p class="points-display">Available Improvement Points: <strong>${data.improvementPoints}</strong></p>
            ${this._generateNavigation()}
            <div class="options-container">
              <div class="role-abilities-section">
                <div class="category-title" data-category="role-abilities">
                  <i class="fas fa-user-tie"></i>
                  Role Abilities & Management
                </div>
                <div class="skill-category" data-category="role-abilities">
                  ${abilityOptions}
                </div>
              </div>
              <div class="skills-section">
                ${skillOptions}
              </div>
            </div>
          </div>
        </div>
        <div class="cyberpunk-app-footer">
          <button type="button" data-button="confirm">Confirm Level Up</button>
          <button type="button" data-button="refund">Refund IP</button>
          <button type="button" data-button="selectCharacter">Select Character</button>
          <button type="button" data-button="cancel">Close Dialog</button>
          <button type="button" data-button="backToTop" class="back-to-top-btn"><i class="fas fa-arrow-up"></i></button>
        </div>
      </div>
    `;
  }

  _generateCharacterHeader(data) {
    let skillCategorySummary = "";
    Object.keys(data.skillCategoryTotals).forEach(category => {
      const categoryData = data.skillCategoryTotals[category];
      skillCategorySummary += `${category.replace(" Skills", "")}: ${categoryData.total} (avg ${categoryData.average}) | `;
    });
    skillCategorySummary = skillCategorySummary.slice(0, -3);

    return `
      <div class="character-header">
        <div class="character-portrait-section">
          <img src="${this.actor.img}" alt="${this.actor.name}" class="character-portrait-large">
          <div class="rank-insignia">
            <i class="${data.rankIcon}"></i>
            <span class="rank-title">${data.rankTitle}</span>
          </div>
        </div>
        <div class="character-details-section">
          <div class="character-name-row">
            <div class="character-name">${this.actor.name}</div>
            <div class="character-level">Level ${data.characterLevel}</div>
          </div>
          <div class="progress-bar-container">
            <div class="progress-bar">
              <div class="progress-fill" style="width: ${data.progressPercent}%"></div>
            </div>
            <span class="progress-text">${data.currentLevelProgress}/${CharacterLevelUpApp.IP_PER_LEVEL} IP to Level ${data.characterLevel + 1}</span>
          </div>
          <div class="character-stats">
            <div class="stat-row">
              <div class="stat-item">Total IP Value: <span class="stat-value">${data.totalIPSpent}</span></div>
              <div class="stat-item">Skills Purchased: <span class="stat-value">${data.totalSkills}</span></div>
            </div>
            <div class="stat-row">
              <div class="stat-item">Highest Level Skill: <span class="stat-value">${data.highestSkill.name} (${data.highestSkill.level})</span></div>
              <div class="stat-item">Expert Skills (6+): <span class="stat-value">${data.expertSkillsCount}</span></div>
            </div>
            <div class="stat-row">
              <div class="stat-item">Specialization (5+): <span class="stat-value specialization">${data.topSpecialization.name} (${data.topSpecialization.score})</span></div>
              <div class="stat-item">Threat Level: <span class="stat-value threat-level" style="color: ${data.threatColor}">${data.threatCategory} (${data.threatLevel})</span></div>
            </div>
          </div>
          <div class="skill-categories-summary" title="${skillCategorySummary}">
            <div class="categories-grid">
              ${Object.keys(data.skillCategoryTotals).map(category => {
                const categoryData = data.skillCategoryTotals[category];
                const fullName = category.replace(" Skills", "");
                return `<div class="category-stat"><span class="category-name">${fullName}</span><span class="category-value">${categoryData.total}</span></div>`;
              }).join('')}
            </div>
          </div>
          ${PLAYER_COMPARISON_CONFIG.mode !== "off" ? `
          <div class="character-header-actions">
            <button class="header-action-btn" data-button="comparePlayer">
              <i class="fas fa-users"></i>
              <span>Compare Skills</span>
            </button>
          </div>
          ` : ''}
        </div>
      </div>
    `;
  }

  _generateNavigation() {
    return `
      <div class="navigation-menu">
        <div class="nav-title-row">
          <div class="nav-title">Navigation</div>
          <div class="search-container">
            <input type="text" id="skill-search" placeholder="Search skills..." class="skill-search-input">
            <i class="fas fa-search search-icon"></i>
          </div>
        </div>
        <div class="nav-buttons">
          <div class="nav-row">
            <button class="nav-btn" data-scroll="role-abilities-section"><i class="fas fa-user-tie"></i><span>Roles</span></button>
            <button class="nav-btn" data-scroll="Awareness Skills"><i class="fas fa-eye"></i><span>Awareness</span></button>
            <button class="nav-btn" data-scroll="Body Skills"><i class="fas fa-running"></i><span>Body</span></button>
            <button class="nav-btn" data-scroll="Control Skills"><i class="fas fa-car"></i><span>Control</span></button>
            <button class="nav-btn" data-scroll="Education Skills"><i class="fas fa-book"></i><span>Education</span></button>
          </div>
          <div class="nav-row">
            <button class="nav-btn" data-scroll="Fighting Skills"><i class="fas fa-fist-raised"></i><span>Fighting</span></button>
            <button class="nav-btn" data-scroll="Performance Skills"><i class="fas fa-theater-masks"></i><span>Performance</span></button>
            <button class="nav-btn" data-scroll="Ranged Weapon Skills"><i class="fas fa-crosshairs"></i><span>Ranged</span></button>
            <button class="nav-btn" data-scroll="Social Skills"><i class="fas fa-comments"></i><span>Social</span></button>
            <button class="nav-btn" data-scroll="Technique Skills"><i class="fas fa-tools"></i><span>Technique</span></button>
          </div>
        </div>
      </div>
    `;
  }

  _generateSkillOptions(skills) {
    const categoryIcons = {
      "Awareness Skills": "fas fa-eye", "Body Skills": "fas fa-running", "Control Skills": "fas fa-car",
      "Education Skills": "fas fa-book", "Fighting Skills": "fas fa-fist-raised", "Performance Skills": "fas fa-theater-masks",
      "Ranged Weapon Skills": "fas fa-crosshairs", "Social Skills": "fas fa-comments", "Technique Skills": "fas fa-tools"
    };

    let skillOptions = "";
    Object.keys(this.skillCategories).forEach((category) => {
      const icon = categoryIcons[category] || "fas fa-question-circle";
      skillOptions += `
        <div class="category-title" data-category="${category}" data-original-icon="${icon}">
          <i class="${icon}"></i>${category}
        </div>
        <div class="skill-category" data-category="${category}">`;
      
      this.skillCategories[category].forEach((skillName) => {
        const skill = skills.find((s) => s.name === skillName);
        if (skill) {
          const level = skill.system.level;
          const description = this.manualDescriptions[skill.name] || "No description available.";
          const icon = this.uniqueIcons[skill.name] || "fas fa-question-circle";
          let pips = "";
          for (let i = 0; i < 10; i++) { pips += `<span class="pip ${i < level ? "filled" : ""}"></span>`; }

          if (level >= 10) {
            skillOptions += `
              <div class="cyber-tile skill-card selectable" data-id="${skill._id}" data-type="skill" data-max-level="true">
                <div class="skill-icon-container"><i class="${icon} skill-icon"></i></div>
                <div class="skill-info"><strong>${skill.name}</strong> (Level ${level}) - <span style="color: var(--cp-secondary);">Max Level</span><br>
                <span class="skill-description">${description}</span><div class="pip-container">${pips}</div></div>
              </div>`;
          } else {
            const nextLevel = level + 1;
            const cost = this.difficultSkills.includes(skill.name) ? this.costMap.difficult[nextLevel - 1] : this.costMap.typical[nextLevel - 1];
            skillOptions += `
              <div class="cyber-tile skill-card selectable" data-id="${skill._id}" data-type="skill" data-cost="${cost}">
                <div class="skill-icon-container"><i class="${icon} skill-icon"></i></div>
                <div class="skill-info"><strong>${skill.name}</strong> (Level ${level}) - <span style="color: var(--cp-secondary);">Cost: ${cost} I.P.</span><br>
                <span class="skill-description">${description}</span><div class="pip-container">${pips}</div></div>
              </div>`;
          }
        }
      });
      skillOptions += `</div>`;
    });
    return skillOptions;
  }

  _generateAbilityOptions(roles) {
    let abilityOptions = "";
    
    const roleText = roles.length === 1 ? "ROLE" : "ROLES";
    if (roles.length > 0) {
      abilityOptions += `<div class="role-section-header">${roleText}</div>`;
      abilityOptions += `<div class="role-badges-container">`;
      roles.forEach((role) => {
        const roleName = role.name.toLowerCase();
        const roleAbilityName = this.roleAbilitiesMapping[roleName] || role.system?.mainRoleAbility;
        if (roleAbilityName) {
          let abilityLevel = role.system?.rank || role.system?.value || 0;
          const icon = this.uniqueIcons[roleAbilityName] || "fas fa-question-circle";
          abilityOptions += `<div class="role-badge"><i class="${icon}"></i><span>${role.name}</span><span class="role-badge-rank">Rank ${abilityLevel}</span></div>`;
        }
      });
      abilityOptions += `</div>`;
    }
    
    if (roles.length > 0) {
      abilityOptions += `<div class="role-abilities-list">`;
      roles.forEach((role) => {
        const roleName = role.name.toLowerCase();
        const roleAbilityName = this.roleAbilitiesMapping[roleName] || role.system?.mainRoleAbility;
        if (roleAbilityName) {
          let abilityLevel = role.system?.rank || role.system?.value || 0;
          const description = this.manualDescriptions[roleAbilityName] || "No description available.";
          const icon = this.uniqueIcons[roleAbilityName] || "fas fa-question-circle";
          let pips = "";
          for (let i = 0; i < 10; i++) { pips += `<span class="pip ${i < abilityLevel ? "filled" : ""}"></span>`; }

          if (abilityLevel >= 10) {
            abilityOptions += `
              <div class="cyber-tile skill-card selectable" data-id="${role._id}" data-type="ability" data-max-level="true">
                <div class="skill-icon-container"><i class="${icon} skill-icon"></i></div>
                <div class="skill-info"><strong>${roleAbilityName}</strong> (Rank ${abilityLevel}) - <span style="color: var(--cp-secondary);">Max Level</span><br>
                <span class="skill-description">${description}</span><div class="pip-container">${pips}</div></div>
              </div>`;
          } else {
            const nextLevel = abilityLevel + 1;
            const costIndex = nextLevel - 1;
            const cost = this.costMap.roleAbility[costIndex];
            const finalCost = cost !== undefined ? cost : (costIndex >= 0 && costIndex < 10 ? this.costMap.roleAbility[costIndex] : 60);
            abilityOptions += `
              <div class="cyber-tile skill-card selectable" data-id="${role._id}" data-type="ability" data-cost="${finalCost}">
                <div class="skill-icon-container"><i class="${icon} skill-icon"></i></div>
                <div class="skill-info"><strong>${roleAbilityName}</strong> (Rank ${abilityLevel}) - <span style="color: var(--cp-secondary);">Cost: ${finalCost} I.P.</span><br>
                <span class="skill-description">${description}</span><div class="pip-container">${pips}</div></div>
              </div>`;
          }
        }
      });
      abilityOptions += `</div>`;
    }
    
    const existingRoleNames = roles.map(role => role.name.toLowerCase());
    const availableNewRoles = this.availableRoles.filter(roleData => !existingRoleNames.includes(roleData.name.toLowerCase()));
    
    const allRolesRank4Plus = roles.length === 0 || roles.every(role => {
      const rank = role.system?.rank || role.system?.value || 0;
      return rank >= 4;
    });

    if (availableNewRoles.length > 0 || roles.length === 0) {
      let canBuy = allRolesRank4Plus;
      let statusText = "";
      if (roles.length === 0) { statusText = "Choose Starting Role (60 I.P.)"; canBuy = true; }
      else if (!allRolesRank4Plus) {
        const lowRoles = roles.filter(role => { const rank = role.system?.rank || role.system?.value || 0; return rank < 4; }).map(role => `${role.name} (Rank ${role.system?.rank || role.system?.value || 0})`);
        statusText = `All roles must be Rank 4+. Low: ${lowRoles.join(', ')}`; canBuy = false;
      } else { statusText = "Add New Role (60 I.P.)"; }
      
      abilityOptions += `
        <div class="add-role-section">
          <div class="add-role-card ${!canBuy ? 'role-locked' : ''}" id="addRoleButton" ${!canBuy ? 'data-locked="true"' : ''}>
            <div class="add-role-icon"><i class="fas fa-plus"></i></div>
            <div class="add-role-info">
              <strong>${roles.length === 0 ? 'Choose Starting Role' : 'Add Role'}</strong><br>
              <span class="role-status ${canBuy ? 'available' : 'locked'}">${statusText}</span>
            </div>
          </div>
        </div>`;
    }

    return abilityOptions;
  }

  activateListeners(html) {
    super.activateListeners(html);
    
    html.find(".skill-card, .role-card").on("click", (event) => {
      const card = $(event.currentTarget);
      if (!card.hasClass('role-locked')) { card.toggleClass("selected"); }
    });
    
    html.find(".category-title").on("click", (event) => {
      const title = $(event.currentTarget);
      const category = title.data('category');
      const skillCategory = html.find(`.skill-category[data-category="${category}"]`);
      title.toggleClass("collapsed");
      skillCategory.toggleClass("collapsed");
    });
    
    html.find("#addRoleButton").on("click", (event) => {
      const button = $(event.currentTarget);
      if (!button.hasClass('role-locked')) { this._showRoleSelectionDialog(); }
    });
    
    html.find(".nav-btn").on("click", (event) => {
      const scrollTarget = $(event.currentTarget).data('scroll');
      this._scrollToCategory(scrollTarget);
    });

    html.find('#skill-search').on('input', (event) => {
      const searchTerm = event.target.value.toLowerCase();
      this._filterSkills(searchTerm);
    });

    html.find('#skill-search').on('keypress', (event) => {
      if (event.which === 13) {
        const searchTerm = event.target.value.toLowerCase().trim();
        this._autoScrollToSkill(searchTerm);
      }
    });

    html.find('[data-button="comparePlayer"]').on("click", () => this._showPlayerComparison());
    html.find('[data-button="confirm"]').on("click", () => this._onConfirmLevelUp());
    html.find('[data-button="refund"]').on("click", () => this._onRefundIP());
    html.find('[data-button="selectCharacter"]').on("click", () => this._onSelectCharacter());
    html.find('[data-button="cancel"]').on("click", () => this.close());
    html.find('[data-button="backToTop"]').on("click", () => this._scrollToTop());
  }

  async _onConfirmLevelUp() {
    const selectedCards = this.element.find('.skill-card.selected, .role-card.selected').filter('[data-max-level!="true"]:not([data-locked="true"])');
    if (!selectedCards.length) { ui.notifications.warn("Please select at least one skill, ability, or role to upgrade that is not maxed out!"); return; }

    let totalCost = 0;
    let selectedItems = [];
    selectedCards.each((_, card) => {
      const $card = $(card);
      const itemId = $card.data('id');
      const itemType = $card.data('type');
      const cost = parseInt($card.data('cost'), 10);
      if (itemType === "newRole") {
        const roleName = $card.data('role-name');
        selectedItems.push({ type: "newRole", roleName: roleName, cost: cost });
      } else {
        selectedItems.push({ id: itemId, type: itemType, cost: cost });
      }
      totalCost += cost;
    });

    if (totalCost > this.improvementPoints) { ui.notifications.error("Insufficient Improvement Points for the selected upgrades."); return; }
    await this._showConfirmationDialog(selectedItems, totalCost, "upgrade");
  }

  async _onRefundIP() {
    const selectedCards = this.element.find('.skill-card.selected');
    if (!selectedCards.length) { ui.notifications.warn("Please select at least one skill or ability to refund!"); return; }

    let totalRefund = 0;
    let selectedItems = [];
    selectedCards.each((_, card) => {
      const itemId = $(card).data('id');
      const itemType = $(card).data('type');
      const selectedItem = this.actor.items.get(itemId);
      let currentLevel = itemType === "skill" ? selectedItem.system.level : selectedItem.system.rank;
      let refundCost;
      if (currentLevel > 0) {
        if (itemType === "ability" && selectedItem.system.mainRoleAbility) { refundCost = this.costMap.roleAbility[currentLevel - 1]; }
        else if (itemType === "skill" && this.difficultSkills.includes(selectedItem.name)) { refundCost = this.costMap.difficult[currentLevel - 1]; }
        else if (itemType === "skill") { refundCost = this.costMap.typical[currentLevel - 1]; }
        selectedItems.push({ id: itemId, type: itemType, cost: refundCost });
        totalRefund += refundCost;
      }
    });
    await this._showConfirmationDialog(selectedItems, totalRefund, "refund");
  }

  async _onSelectCharacter() { this.close(); await renderCharacterSelectionDialog(); }

  _scrollToTop() { this.element.find('.cyberpunk-app-content')[0].scrollTo({ top: 0, behavior: 'smooth' }); }

  _filterSkills(searchTerm) {
    const skillCards = this.element.find('.skill-card');
    skillCards.each((_, card) => {
      const $card = $(card);
      const skillName = $card.find('strong').first().text().toLowerCase();
      const skillDescription = $card.find('.skill-description').text().toLowerCase();
      if (skillName.includes(searchTerm) || skillDescription.includes(searchTerm)) { $card.removeClass('hidden'); }
      else { $card.addClass('hidden'); }
    });
    this.element.find('.skill-category').each((_, category) => {
      const $category = $(category);
      const visibleCards = $category.find('.skill-card:not(.hidden)');
      const $categoryTitle = this.element.find(`[data-category="${$category.data('category')}"]`).first();
      if (visibleCards.length === 0 && searchTerm) { $categoryTitle.addClass('hidden'); $category.addClass('hidden'); }
      else { $categoryTitle.removeClass('hidden'); $category.removeClass('hidden'); }
    });
  }

  _autoScrollToSkill(searchTerm) {
    if (!searchTerm) return;
    const skillCards = this.element.find('.skill-card:not(.hidden)');
    let exactMatch = null; let partialMatches = [];
    skillCards.each((_, card) => {
      const $card = $(card);
      const skillName = $card.find('strong').first().text().toLowerCase();
      if (skillName === searchTerm) { exactMatch = card; }
      else if (skillName.includes(searchTerm)) { partialMatches.push(card); }
    });
    let targetCards = []; let scrollTarget = null; let matchType = "";
    if (exactMatch) { targetCards = [exactMatch]; scrollTarget = exactMatch; matchType = "exact"; }
    else if (partialMatches.length === 1) { targetCards = [partialMatches[0]]; scrollTarget = partialMatches[0]; matchType = "partial"; }
    else if (partialMatches.length > 1) { targetCards = partialMatches; scrollTarget = partialMatches[0]; matchType = "multiple"; }
    if (targetCards.length > 0) {
      const targetCategories = new Set();
      targetCards.forEach(card => { const category = $(card).closest('.skill-category').data('category'); targetCategories.add(category); });
      this.element.find('.category-title').each((_, title) => {
        const $title = $(title); const category = $title.data('category');
        const $skillCategory = this.element.find(`.skill-category[data-category="${category}"]`);
        if (!targetCategories.has(category) && category !== 'role-abilities') { $title.addClass('collapsed'); $skillCategory.addClass('collapsed'); }
      });
      targetCategories.forEach(categoryName => {
        const targetCategoryTitle = this.element.find(`.category-title[data-category="${categoryName}"]`);
        const targetCategory = this.element.find(`.skill-category[data-category="${categoryName}"]`);
        targetCategoryTitle.removeClass('collapsed'); targetCategory.removeClass('collapsed');
      });
      setTimeout(() => { scrollTarget.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 100);
      targetCards.forEach(card => { $(card).addClass('selected'); });
      setTimeout(() => { targetCards.forEach(card => { $(card).removeClass('selected'); }); }, 3000);
      if (matchType === "exact") { ui.notifications.info(`Found: ${$(targetCards[0]).find('strong').first().text()}`); }
      else if (matchType === "partial") { ui.notifications.info(`Found: ${$(targetCards[0]).find('strong').first().text()} (partial match)`); }
      else if (matchType === "multiple") {
        const skillNames = targetCards.map(card => $(card).find('strong').first().text()).join(', ');
        ui.notifications.warn(`${targetCards.length} matches found: ${skillNames}`);
      }
    } else { ui.notifications.warn(`No matches found for "${searchTerm}"`); }
  }

  async _showPlayerComparison() {
    let charactersToCompare = [];
    if (PLAYER_COMPARISON_CONFIG.mode === "players") {
      charactersToCompare = game.actors.filter(actor => 
        actor.type === "character" && 
        Object.entries(actor.ownership).some(([userId, level]) => level === 3 && userId !== "default" && !game.users.get(userId)?.isGM) &&
        actor.id !== this.actor.id
      );
    } else if (PLAYER_COMPARISON_CONFIG.mode === "scene") {
      const currentSceneTokens = canvas.tokens.placeables;
      const actorsInScene = currentSceneTokens.map(token => token.actor).filter(actor => actor);
      charactersToCompare = actorsInScene.filter((actor, index, self) => index === self.findIndex(a => a.id === actor.id));
    }
    
    const perceptionSkill = this.actor.items.find(skill => skill.name === "Perception");
    const perceptionLevel = (perceptionSkill?.system.level || 0);
    const intBase = this.actor.system.stats.int.value || 0;
    const currentPerception = perceptionLevel + intBase;
    
    if (currentPerception < 6) { return ui.notifications.warn("You need at least total Perception of 6 to analyze other players!"); }
    if (charactersToCompare.length <= 1) {
      const modeText = PLAYER_COMPARISON_CONFIG.mode === "players" ? "in the world" : "in the current scene";
      return ui.notifications.info(`No other characters detected ${modeText} to compare with.`);
    }
    
    let comparisonData = charactersToCompare.map(actor => {
      const skills = actor.items.filter(item => item.type === "skill");
      const roles = actor.items.filter(item => item.type === "role");
      let totalSkillPoints = 0;
      skills.forEach(skill => totalSkillPoints += skill.system.level || 0);
      roles.forEach(role => totalSkillPoints += role.system?.rank || 0);
      return { name: actor.name, img: actor.img, totalSkills: totalSkillPoints, threatLevel: this._calculateThreatLevel(skills, roles, actor), topSkill: this._getTopSkill(skills), specialization: this._getSpecialization(skills), characterLevel: Math.floor(this._calculateTotalIPSpent(skills, roles) / CharacterLevelUpApp.IP_PER_LEVEL) + 1, isCurrentCharacter: actor.id === this.actor.id };
    });

    if (currentPerception >= 15) { comparisonData.sort((a, b) => b.totalSkills - a.totalSkills); }
    else if (currentPerception >= 10) { comparisonData.sort((a, b) => b.threatLevel - a.threatLevel); }
    else { comparisonData = comparisonData.sort(() => Math.random() - 0.5); }
    
    let comparisonHTML = `
      <div class="player-comparison-container">
        <div class="cyberpunk-header">
          <pre class="cyberpunk-art">
  ██████╗ ██╗      █████╗ ██╗   ██╗███████╗██████╗ 
  ██╔══██╗██║     ██╔══██╗╚██╗ ██╔╝██╔════╝██╔══██╗
  ██████╔╝██║     ███████║ ╚████╔╝ █████╗  ██████╔╝
  ██╔═══╝ ██║     ██╔══██║  ╚██╔╝  ██╔══╝  ██╔══██╗
  ██║     ███████╗██║  ██║   ██║   ███████╗██║  ██║
  ╚═╝     ╚══════╝╚═╝  ╚═╝   ╚═╝   ╚══════╝╚═╝  ╚═╝
          </pre>
          <p class="cyberpunk-message">"Analyzing visible targets in the area..."</p>
          <p class="scene-info">${PLAYER_COMPARISON_CONFIG.mode === "players" ? `World Analysis | Characters Detected: ${charactersToCompare.length}` : `Scene: ${canvas.scene.name} | Characters Detected: ${charactersToCompare.length}`}</p>
        </div>
        <div class="comparison-stats">
          <div class="current-player-highlight">
            <h3>Your Analysis Results:</h3>
            <p><strong>Perception Total:</strong> ${currentPerception} (Skill: ${perceptionLevel} + INT: ${intBase})</p>
            <p><strong>Analysis Depth:</strong> ${this._getAnalysisDepth(currentPerception)}</p>
            <p><strong>Scan Range:</strong> Current Scene Only</p>
          </div>
        </div>
        <div class="players-grid">`;
        
    comparisonData.forEach((player, index) => {
      const rank = index + 1;
      const rankIcon = this._getRankIcon(rank);
      let threatCategory = "MINIMAL"; let threatColor = "#4CAF50";
      if (player.threatLevel >= 300) { threatCategory = "ADAM SMASHER"; threatColor = "#B71C1C"; }
      else if (player.threatLevel >= 100) { threatCategory = "EXTREME"; threatColor = "#FF9800"; }
      else if (player.threatLevel >= 80) { threatCategory = "SEVERE"; threatColor = "#F44336"; }
      else if (player.threatLevel >= 60) { threatCategory = "HIGH"; threatColor = "#E91E63"; }
      else if (player.threatLevel >= 40) { threatCategory = "MODERATE"; threatColor = "#9C27B0"; }
      else if (player.threatLevel >= 20) { threatCategory = "LOW"; threatColor = "var(--cp-primary)"; }
      const currentPlayerClass = player.isCurrentCharacter ? 'current-player' : '';
      const visibleInfo = this._getVisibleInfo(currentPerception, player);
      const displayRank = currentPerception >= 10 ? `#${rank}` : `#???`;
      const rankTooltip = currentPerception >= 15 ? 'Ranked by total skills' : currentPerception >= 10 ? 'Ranked by threat level' : 'Random order - insufficient perception';
      comparisonHTML += `
        <div class="player-comparison-card ${currentPlayerClass}" data-rank="${rank}" title="${rankTooltip}">
          <div class="player-rank"><i class="${rankIcon}"></i><span class="rank-number">${displayRank}</span></div>
          <div class="player-basic-info">
            <img src="${player.img}" alt="${player.name}" class="player-portrait">
            <div class="player-details">
              <strong class="player-name">${player.name}${player.isCurrentCharacter ? ' (You)' : ''}</strong>
              ${visibleInfo.level ? `<div class="detail-row">Level: <span class="stat-value">${player.characterLevel}</span></div>` : ''}
              ${visibleInfo.skills ? `<div class="detail-row">Total Skills: <span class="stat-value">${player.totalSkills}</span></div>` : '<div class="detail-row">Total Skills: <span class="hidden-stat">??</span></div>'}
              ${visibleInfo.threat ? `<div class="detail-row">Threat: <span class="stat-value" style="color: ${threatColor}">${threatCategory}</span></div>` : '<div class="detail-row">Threat: <span class="hidden-stat">??</span></div>'}
              ${visibleInfo.topSkill ? `<div class="detail-row">Top Skill: <span class="stat-value">${player.topSkill}</span></div>` : '<div class="detail-row">Top Skill: <span class="hidden-stat">??</span></div>'}
              ${visibleInfo.specialization ? `<div class="detail-row">Specialty: <span class="stat-value specialization">${player.specialization}</span></div>` : '<div class="detail-row">Specialty: <span class="hidden-stat">??</span></div>'}
            </div>
          </div>
        </div>`;
    });
    
    comparisonHTML += `
        </div>
        <div class="perception-legend">
          <h4>Perception Analysis Levels:</h4>
          <ul>
            <li><strong>6-9:</strong> Basic threat assessment only - <em>Random display order</em></li>
            <li><strong>10-14:</strong> + Skill totals and character levels - <em>Ordered by threat level</em></li>
            <li><strong>15-17:</strong> + Top skills and combat analysis - <em>Ordered by total skills</em></li>
            <li><strong>18:</strong> Complete analysis - all information revealed</li>
          </ul>
          <p class="note"><em>Analysis limited to characters visible in current scene.</em></p>
        </div>
      </div>`;
    
    new Dialog({
      title: `Scene Analysis - ${canvas.scene.name}`,
      content: comparisonHTML,
      buttons: { close: { label: "Close Analysis" } },
      default: "close"
    }, { width: 800, height: 600, resizable: true }).render(true);
  }

  _calculateThreatLevel(skills, roles, actor) {
    let threatLevel = 0;
    const combatSkills = ["Brawling", "Evasion", "Martial Arts", "Martial Arts (Aikido)", "Martial Arts (Arasaka-te)", "Martial Arts (Arnis)", "Martial Arts (Boxing)", "Martial Arts (Capoeira)", "Martial Arts (Choy Li Fut)", "Martial Arts (Drunken Fist)", "Martial Arts (Gun Fu)", "Martial Arts (Judo)", "Martial Arts (Jujutsu)", "Martial Arts (Karate)", "Martial Arts (Kendo)", "Martial Arts (Krav Maga)", "Martial Arts (Kung Fu)", "Martial Arts (Kyudo)", "Martial Arts (Militech Commando Training)", "Martial Arts (Muay Thai)", "Martial Arts (Multiarm Melee)", "Martial Arts (Panzer Faust)", "Martial Arts (Silat)", "Martial Arts (Sov-System)", "Martial Arts (Sumo)", "Martial Arts (Taekwondo)", "Martial Arts (Tai Chi)", "Martial Arts (Thamoc)", "Martial Arts (Thrash Sambo)", "Martial Arts (Wrestling)", "Melee Weapon", "Archery", "Autofire", "Handgun", "Heavy Weapons", "Shoulder Arms"];
    let peakCombatBase = 0;
    combatSkills.forEach(skillName => {
      const skill = skills.find(s => s.name === skillName);
      if (skill) {
        const level = skill.system.level || 0;
        if (level > 0) {
          const statKey = skill.system.stat;
          const statValue = (statKey && actor.system.stats[statKey]) ? (actor.system.stats[statKey].value || 0) : 0;
          const base = statValue + level;
          threatLevel += base;
          if (base > peakCombatBase) { peakCombatBase = base; }
        }
      }
    });
    if (peakCombatBase >= 18) { threatLevel += 25; }
    else if (peakCombatBase >= 14) { threatLevel += 15; }
    else if (peakCombatBase >= 10) { threatLevel += 5; }
    roles.forEach(role => {
      const rank = role.system?.rank || role.system?.value || 0; const roleName = role.name.toLowerCase();
      if (roleName === "solo") threatLevel += rank * 10;
      else if (roleName === "lawman") threatLevel += rank * 6;
      else if (roleName === "netrunner") threatLevel += CharacterLevelUpApp.INTERFACE_THREAT[Math.min(rank, 10) - 1] || 0;
      else if (roleName === "nomad") threatLevel += rank * 4;
      else threatLevel += rank * 2;
    });
    const refValue = actor.system.stats?.ref?.value || 0;
    if (refValue >= 8) { threatLevel += 10; }
    const bodyValue = actor.system.stats?.body?.value || 0;
    if (bodyValue >= 16) { threatLevel += 10; }
    else if (bodyValue >= 15) { threatLevel += 8; }
    else if (bodyValue >= 14) { threatLevel += 6; }
    else if (bodyValue >= 11) { threatLevel += 5; }
    else if (bodyValue >= 9) { threatLevel += 3; }
    return threatLevel;
  }

  _getTopSkill(skills) {
    let topSkill = { name: "None", level: 0 };
    skills.forEach(skill => { const level = skill.system.level || 0; if (level > topSkill.level) { topSkill = { name: skill.name, level: level }; } });
    return `${topSkill.name} (${topSkill.level})`;
  }

  _getSpecialization(skills) {
    const skillCategoryTotals = {};
    Object.keys(this.skillCategories).forEach(category => {
      let categoryCount = 0;
      let categoryRank5PlusCount = 0;
      let categoryTotal = 0;
      this.skillCategories[category].forEach(skillName => {
        const skill = skills.find(s => s.name === skillName);
        if (skill) {
          const level = skill.system.level || 0;
          categoryTotal += level;
          if (level > 0) {
            categoryCount++;
            if (level >= 5) { categoryRank5PlusCount++; }
          }
        }
      });
      skillCategoryTotals[category] = {
        rank5PlusCount: categoryRank5PlusCount,
        average: categoryCount > 0 ? (categoryTotal / categoryCount) : 0
      };
    });
    let topSpecialization = { name: "Generalist", score: 0, average: 0 };
    Object.keys(skillCategoryTotals).forEach(category => {
      const catData = skillCategoryTotals[category];
      const isBetter = catData.rank5PlusCount > topSpecialization.score
        || (catData.rank5PlusCount === topSpecialization.score && catData.rank5PlusCount > 0 && catData.average > topSpecialization.average);
      if (isBetter) {
        topSpecialization = { name: category.replace(" Skills", ""), score: catData.rank5PlusCount, average: catData.average };
      }
    });
    return `${topSpecialization.name} (${topSpecialization.score})`;
  }

  _calculateTotalIPSpent(skills, roles) {
    let totalIPSpent = 0;
    skills.forEach(skill => {
      const level = skill.system.level || 0;
      if (level > 0) {
        const isDifficult = this.difficultSkills.includes(skill.name);
        const costs = isDifficult ? this.costMap.difficult : this.costMap.typical;
        for (let i = 0; i < level; i++) { totalIPSpent += costs[i] || 0; }
      }
    });
    roles.forEach(role => {
      const rank = role.system?.rank || role.system?.value || 0;
      if (rank > 0) { for (let i = 0; i < rank; i++) { totalIPSpent += this.costMap.roleAbility[i] || 0; } }
    });
    return totalIPSpent;
  }

  _getAnalysisDepth(perceptionLevel) {
    if (perceptionLevel >= 20) return "Perfect Analysis";
    if (perceptionLevel >= 15) return "Expert Assessment";
    if (perceptionLevel >= 10) return "Detailed Evaluation";
    if (perceptionLevel >= 6) return "Basic Threat Analysis";
    return "Insufficient";
  }

  _getRankIcon(rank) {
    const icons = ["fas fa-crown", "fas fa-medal", "fas fa-award", "fas fa-star", "fas fa-star", "fas fa-chevron-up", "fas fa-chevron-up", "fas fa-chevron-up", "fas fa-chevron-up", "fas fa-chevron-up"];
    return icons[rank - 1] || "fas fa-user";
  }

  _getVisibleInfo(perceptionLevel, player) {
    return { level: perceptionLevel >= 10, skills: perceptionLevel >= 10, threat: perceptionLevel >= 6, topSkill: perceptionLevel >= 15, specialization: perceptionLevel >= 18 };
  }

  async _showConfirmationDialog(selectedItems, totalCost, action) {
    let confirmMessage = `<p>Are you sure you want to ${action} the following ${action === "refund" ? "skills or abilities" : "skills, abilities, or roles"}?</p><ul>`;
    selectedItems.forEach(item => {
      if (item.type === "newRole") {
        const roleData = this.availableRoles.find(r => r.name === item.roleName);
        confirmMessage += `<li>New Role: ${roleData.displayName} - Cost: ${item.cost} IP</li>`;
      } else {
        const selectedItem = this.actor.items.get(item.id);
        const costLabel = action === "refund" ? "Refund" : "Cost";
        confirmMessage += `<li>${selectedItem.name} - ${costLabel}: ${item.cost} IP</li>`;
      }
    });
    confirmMessage += `</ul><p><strong>Total ${action === "refund" ? "Refund" : "Cost"}: ${totalCost} IP</strong></p>`;

    return new Promise((resolve) => {
      new Dialog({
        title: `Confirm ${action === "refund" ? "Refund" : "Changes"}`,
        content: confirmMessage,
        buttons: {
          yes: { label: "Yes", callback: async () => { if (action === "refund") { await this._executeRefunds(selectedItems, totalCost); } else { await this._executeUpgrades(selectedItems, totalCost); } resolve(true); } },
          no: { label: "No", callback: () => resolve(false) }
        }
      }).render(true);
    });
  }

  async _executeUpgrades(selectedItems, totalCost) {
    playUpgradeSound();
    let updates = [];
    
    for (const item of selectedItems) {
      if (item.type === "newRole") {
        await this._purchaseNewRoleFromUpgrade(item);
      } else {
        const selectedItem = this.actor.items.get(item.id);
        let newLevel;
        if (item.type === "skill" && selectedItem.system.level !== undefined) {
          newLevel = selectedItem.system.level + 1;
          updates.push({ _id: selectedItem._id, "system.level": newLevel });
        } else if (item.type === "ability" && selectedItem.system.rank !== undefined) {
          newLevel = selectedItem.system.rank + 1;
          updates.push({ _id: selectedItem._id, "system.rank": newLevel });
          if (["Combat Awareness", "Medicine", "Maker"].includes(selectedItem.system.mainRoleAbility)) {
            this._allocateSubAbilities(selectedItem, newLevel);
          }
        }
      }
    }

    if (updates.length > 0) { await this.actor.updateEmbeddedDocuments("Item", updates); }
    
    const allItemsList = selectedItems.map(item => {
      if (item.type === "newRole") { const roleData = this.availableRoles.find(r => r.name === item.roleName); return `New Role: ${roleData.displayName}`; }
      else { const selectedItem = this.actor.items.get(item.id); return selectedItem ? selectedItem.name : "Unknown Item"; }
    }).join(", ");

    await this.actor.deltaLedgerProperty("improvementPoints", -totalCost, `Upgraded: ${allItemsList}`);
    this.improvementPoints -= totalCost;

    for (const item of selectedItems) {
      if (item.type !== "newRole") {
        const selectedItem = this.actor.items.get(item.id);
        if (selectedItem) {
          const newLevel = item.type === "skill" ? selectedItem.system.level : selectedItem.system.rank;
          this._createChatMessage(this.actor.name, `upgraded <strong>${selectedItem.name}</strong>`, newLevel, this.actor.name);
          if (selectedItem.system.mainRoleAbility && selectedItem.system.mainRoleAbility === "Operator") {
            await this._updateHaggleToMatchOperator(selectedItem, newLevel);
          }
        }
      }
    }

    ui.notifications.info(`Successfully processed ${selectedItems.length} upgrades.`);
    this.render(true);
  }

  _debugAvailableRoles() {
    const roleCompendium = game.packs.find(pack => pack.documentName === "Item" && pack.metadata.label.toLowerCase().includes("role"));
    if (roleCompendium) {
      roleCompendium.getDocuments().then(roleItems => {
        console.log("Available roles in compendium:", roleItems.map(r => r.name));
        ui.notifications.info("Check console for available role names");
      });
    }
  }

  async _executeRefunds(selectedItems, totalRefund) {
    playRefundSound();
    let updates = [];
    
    for (const item of selectedItems) {
      const selectedItem = this.actor.items.get(item.id);
      let newLevel;
      if (item.type === "skill" && selectedItem.system.level !== undefined && selectedItem.system.level > 0) {
        newLevel = selectedItem.system.level - 1;
        updates.push({ _id: selectedItem._id, "system.level": newLevel });
      } else if (item.type === "ability" && selectedItem.system.rank !== undefined && selectedItem.system.rank > 0) {
        newLevel = selectedItem.system.rank - 1;
        updates.push({ _id: selectedItem._id, "system.rank": newLevel });
        if (["Combat Awareness", "Medicine", "Maker"].includes(selectedItem.system.mainRoleAbility)) {
          this._allocateSubAbilities(selectedItem, newLevel);
        }
      }
    }

    await this.actor.updateEmbeddedDocuments("Item", updates);

    let refundedItemsList = selectedItems.map(item => { const selectedItem = this.actor.items.get(item.id); return selectedItem ? selectedItem.name : "Unknown Item"; }).join(", ");
    await this.actor.deltaLedgerProperty("improvementPoints", totalRefund, `Refunded: ${refundedItemsList}`);
    this.improvementPoints += totalRefund;

    for (const item of selectedItems) {
      const selectedItem = this.actor.items.get(item.id);
      if (selectedItem) {
        const newLevel = item.type === "skill" ? selectedItem.system.level : selectedItem.system.rank;
        this._createChatMessage(this.actor.name, `refunded <strong>${selectedItem.name}</strong>`, newLevel, this.actor.name);
        if (selectedItem.system.mainRoleAbility && selectedItem.system.mainRoleAbility === "Operator") {
          await this._updateHaggleToMatchOperator(selectedItem, newLevel);
        }
      }
    }

    ui.notifications.info(`You have successfully refunded ${selectedItems.length} items.`);
    this.render(true);
  }

  _createChatMessage(actorName, actionDescription, level, tokenName) {
    ChatMessage.create({ content: `<strong>${actorName}</strong> ${actionDescription} to <strong>Level ${level}</strong> (${tokenName}).` });
  }

  async _updateHaggleToMatchOperator(selectedItem, newRank) {
    const haggleAbility = selectedItem.system.abilities?.find((ability) => ability.name.toLowerCase() === "haggle");
    if (haggleAbility) {
      haggleAbility.rank = newRank;
      await this.actor.updateEmbeddedDocuments("Item", [{ _id: selectedItem._id, "system.abilities": selectedItem.system.abilities }]);
      ui.notifications.info(`Haggle has been updated to match Operator rank (${newRank}).`);
    }
  }

  /**
   * Which of a role's sub-abilities can receive allocated points.
   * - Medicine: whitelist (Cryo, Pharma, Surgery); the skill-parent entries are derived.
   * - Maker (Tech): the four Expertise abilities. As of CPR 0.93 these are situational
   *   bonuses rather than varying-skill rolls, but the names and `rank` field are unchanged.
   * - Anything else (e.g. Combat Awareness): every sub-ability.
   * If a whitelist matches nothing (renamed/homebrew role), fall back to every sub-ability.
   */
  _getAllocatableAbilities(roleItem, subAbilities) {
    const mainAbility = roleItem.system?.mainRoleAbility;
    let names = null;
    if (mainAbility === "Medicine") names = this.medicineAllocatableNames;
    else if (mainAbility === "Maker") names = this.makerAllocatableNames;
    if (!names) return subAbilities;
    const matched = subAbilities.filter(a => names.includes(a.name));
    return matched.length > 0 ? matched : subAbilities;
  }

  _allocateSubAbilities(selectedItem, newRank) {
    const subAbilities = selectedItem.system?.abilities;
    if (!subAbilities || !Array.isArray(subAbilities) || subAbilities.length === 0) {
      console.log(`No valid sub-abilities found for ${selectedItem.name}`);
      return;
    }

    // ===== FILTER FOR MEDICINE ROLE =====
    // Only show allocatable abilities (Cryo, Pharma, Surgery)
    // Filter out parent skill items (Medical Tech Skill, Surgery Skill)
    const allocatableAbilities = this._getAllocatableAbilities(selectedItem, subAbilities);

    // Total points that must be distributed. Maker (Tech) grants 2 points per rank
    // (CharacterLevelUpApp.POINTS_PER_RANK); every other role grants 1.
    // Maker rule (CRB): each rank gives +1 in TWO DIFFERENT specialties, so no single
    // specialty can exceed the Maker rank (enforced via the per-ability max of newRank).
    const pointsPerRank = CharacterLevelUpApp.POINTS_PER_RANK[selectedItem.system?.mainRoleAbility] ?? 1;
    const totalPoints = newRank * pointsPerRank;

    if (allocatableAbilities.length === 0) {
      ui.notifications.error("No allocatable abilities found for this role.");
      return;
    }

    let allocationContent = allocatableAbilities.map((subAbility, displayIndex) => {
      const description = this.manualDescriptions[subAbility.name] || "No description available.";
      const icon = this.uniqueIcons[subAbility.name] || "fas fa-question-circle";

      // Surgery: stored rank = skill level (points * 2), back-calculate points spent for display.
      // Medical Tech: derived from Pharma + Cryo, display-only, no direct input. (CRB p.150)
      const isSurgery = subAbility.name === "Surgery";
      const isMedTech = subAbility.name === "Medical Tech";
      const storedRank = subAbility.rank || 0;
      const displayPoints = storedRank;  // Surgery stores points directly, not doubled rank

      let pips = "";
      for (let i = 0; i < 10; i++) { pips += `<span class="pip ${i < displayPoints ? "filled" : ""}"></span>`; }

      let extraNote = "";
      if (isSurgery) {
        extraNote = `<br><span style="color: var(--cp-primary); font-size: 0.8em;">★ 1 point spent = 2 Surgery Skill rank (max rank 10). Current points: ${storedRank}</span>`;
      } else if (isMedTech) {
        extraNote = `<br><span style="color: var(--cp-secondary); font-size: 0.8em;">◆ Auto-set to Pharmaceuticals + Cryosystem Operation points.</span>`;
      }

      const inputHTML = isMedTech
        ? `<input type="number" name="subAbility" data-index="${displayIndex}" value="${displayPoints}" min="0" max="${newRank}" style="width: 60px; text-align: center; opacity: 0.5;" readonly disabled />`
        : `<input type="number" name="subAbility" data-index="${displayIndex}" value="${displayPoints}" min="0" max="${newRank}" style="width: 60px; text-align: center;" />`;

      return `
        <div class="sub-ability-card" data-index="${displayIndex}">
          <div class="sub-ability-icon-container"><i class="${icon} sub-ability-icon"></i></div>
          <div class="sub-ability-info">
            <strong>${subAbility.name}</strong>
            <span class="sub-ability-description">${description}${extraNote}</span>
            <div class="pip-container">${pips}</div>
            <div class="increment-controls">
              <label>Allocate Points:</label>
              ${inputHTML}
            </div>
          </div>
        </div>`;
    }).join("");

    const dialog = new Dialog({
      title: `Allocate Points for ${selectedItem.system.mainRoleAbility}`,
      content: `
        <div class="sub-abilities-dialog">
          <div class="cyberpunk-header">
            <pre class="cyberpunk-art">─── SYSTEM INITIATED ───</pre>
            <p class="cyberpunk-message">"DISTRIBUTE <strong>${totalPoints}</strong> UPGRADE UNITS"</p>
            <p class="cyberpunk-message allocation-counter" style="margin-top:6px;font-weight:bold;">Allocated: <span id="alloc-used">0</span> / ${totalPoints}</p>
          </div>
          <div class="sub-abilities-container">${allocationContent}</div>
        </div>`,
      buttons: {
        confirm: {
          label: "Confirm Allocation",
          callback: async (html) => {
            let allocatedPoints = 0;
            let overCapped = false;
            const allocations = [];

            html.find('input[name="subAbility"]').each((_, input) => {
              // Skip Medical Tech — it's derived from Pharma + Cryo, not directly allocated
              if ($(input).prop("disabled")) { return; }
              const displayIndex = $(input).data("index");
              const points = parseInt($(input).val(), 10);
              if (isNaN(points) || points < 0) { return; }
              if (points > newRank) { overCapped = true; }
              allocatedPoints += points;
              allocations.push({ displayIndex, points });
            });

            if (overCapped) {
              ui.notifications.error(`No single ability can exceed ${newRank} (one point per rank, in two different abilities).`);
              return this._allocateSubAbilities(selectedItem, newRank);
            }
            if (allocatedPoints > totalPoints) {
              ui.notifications.error(`You can only allocate a maximum of ${totalPoints} points.`);
              return this._allocateSubAbilities(selectedItem, newRank);
            }
            if (allocatedPoints < totalPoints) {
              const unusedPoints = totalPoints - allocatedPoints;
              ui.notifications.error(`You have ${unusedPoints} unused points. You must allocate all points.`);
              return this._allocateSubAbilities(selectedItem, newRank);
            }

            // -------------------------------------------------------
            // Write sub-ability ranks into the role item's abilities array.
            //
            // Surgery (CRB p.150): 1 point spent = 2 skill rank.
            //   Player inputs points spent → we store rank = points * 2.
            //   The system's multiplier: 0.5 on Surgery is a bugged lawyer
            //   check; it does NOT auto-calculate rank. Rank is the literal
            //   roll bonus displayed on the sheet.
            //
            // Medical Tech (CRB p.150): rank = Pharmaceuticals + Cryosystem
            //   Operation points. Written directly to the abilities array.
            //   The system does not auto-derive this value.
            //
            // Cryo / Pharma: 1 point spent = rank 1 (1:1, written as-is).
            //
            // NOTE: The system's lawyer() validation check is bugged in this
            // version and will fire a console warning. This is a known issue
            // with the FVTT CPR system and can be safely ignored.
            // -------------------------------------------------------
            const updatedAbilities = JSON.parse(JSON.stringify(subAbilities));

            // First pass: write Cryo and Pharma as-is (1:1)
            // Map displayIndex back to actual subAbilities index
            allocations.forEach(({ displayIndex, points }) => {
              const allocatableAbility = allocatableAbilities[displayIndex];
              const actualIndex = subAbilities.findIndex(a => a.name === allocatableAbility.name);
              
              if (actualIndex >= 0) {
                const name = allocatableAbility.name || "";
                // Skip parent items (Medical Tech, Surgery Skill), but allow sub-abilities (Cryo, Pharma, Surgery)
                if (name !== "Medical Tech" && name !== "Surgery Skill") {
                  updatedAbilities[actualIndex].rank = points;
                }
              }
            });

            // Surgery: store points in Surgery, and 2x that in Surgery Skill (CRB p.150)
            const surgeryAllocation = allocations.find(
              ({ displayIndex }) => allocatableAbilities[displayIndex]?.name === "Surgery"
            );
            if (surgeryAllocation !== undefined) {
              const surgeryAbility = allocatableAbilities[surgeryAllocation.displayIndex];
              const surgeryIdx = subAbilities.findIndex(a => a.name === surgeryAbility.name);
              const surgerySkillIdx = subAbilities.findIndex(a => a.name === "Surgery Skill");
              
              if (surgeryIdx >= 0) {
                // Write points to Surgery
                updatedAbilities[surgeryIdx].rank = surgeryAllocation.points;
              }
              if (surgerySkillIdx >= 0) {
                // Write doubled value to Surgery Skill (max 10)
                updatedAbilities[surgerySkillIdx].rank = Math.min(surgeryAllocation.points * 2, 10);
              }
            }

            // Medical Tech Skill: rank = Pharma points + Cryo points (CRB p.150)
            const pharmaAllocation = allocations.find(
              ({ displayIndex }) => allocatableAbilities[displayIndex]?.name?.includes("Pharmaceuticals")
            );
            const cryoAllocation = allocations.find(
              ({ displayIndex }) => allocatableAbilities[displayIndex]?.name?.includes("Cryosystem")
            );
            const pharmaPoints = pharmaAllocation?.points
              ?? (subAbilities.find(a => a.name?.includes("Pharmaceuticals"))?.rank ?? 0);
            const cryoPoints = cryoAllocation?.points
              ?? (subAbilities.find(a => a.name?.includes("Cryosystem"))?.rank ?? 0);
            const medTechRank = Math.min(pharmaPoints + cryoPoints, 10);
            const medTechIdx = updatedAbilities.findIndex(a => a.name === "Medical Tech Skill");
            if (medTechIdx >= 0) {
              updatedAbilities[medTechIdx].rank = medTechRank;
            }

            // Single write of the entire abilities array
            await this.actor.updateEmbeddedDocuments("Item", [{
              _id: selectedItem._id,
              "system.abilities": updatedAbilities,
            }]);

            ui.notifications.info(`Successfully allocated points for ${selectedItem.name}.`);
          },
        },
      },
      default: "confirm",
      classes: ["sub-abilities-dialog"],
      render: (html) => {
        // Live x/y allocation counter (ignores disabled/derived inputs like Medical Tech)
        const updateCounter = () => {
          let used = 0;
          html.find('input[name="subAbility"]').each((_, input) => {
            if ($(input).prop("disabled")) return;
            const v = parseInt($(input).val(), 10);
            if (!isNaN(v) && v > 0) used += v;
          });
          const $used = html.find('#alloc-used');
          $used.text(used);
          $used.css("color", used === totalPoints ? "#4CAF50" : used > totalPoints ? "var(--cp-secondary)" : "var(--cp-primary)");
        };
        html.find('input[name="subAbility"]').on('input change', updateCounter);
        updateCounter();

        const mainAppZIndex = parseInt(this.element.css('z-index')) || 100;
        const notificationContainer = document.querySelector('#notifications');
        const notificationZIndex = notificationContainer ? parseInt(window.getComputedStyle(notificationContainer).zIndex) || 1000 : 1000;
        const dialogZIndex = mainAppZIndex + 50;
        if (notificationContainer && notificationZIndex < dialogZIndex) { notificationContainer.style.zIndex = dialogZIndex + 100; }
        html.closest('.dialog').css('z-index', dialogZIndex);
      }
    });

    dialog.render(true);
  }

  _showRoleSelectionDialog() {
    const data = this.getData();
    const existingRoleNames = data.roles.map(role => role.name.toLowerCase());
    const availableNewRoles = this.availableRoles.filter(roleData => !existingRoleNames.includes(roleData.name.toLowerCase()));
    
    let roleSelectionContent = "";
    availableNewRoles.forEach(roleData => {
      const cost = 60;
      const icon = this.uniqueIcons[roleData.ability] || "fas fa-question-circle";
      const description = this.manualDescriptions[roleData.ability] || "No description available.";
      roleSelectionContent += `
        <div class="role-selection-card selectable" data-role-name="${roleData.name}" data-type="newRole" data-cost="${cost}">
          <div class="role-selection-icon"><i class="${icon}"></i></div>
          <div class="role-selection-info">
            <strong>${roleData.displayName}</strong><br>
            <span class="role-ability-name">${roleData.ability}</span><br>
            <span class="role-cost">Cost: ${cost} I.P.</span><br>
            <span class="role-description">${description}</span>
          </div>
        </div>`;
    });
    
    const dialogContent = `
      ${style}
      <div class="role-selection-container">
        <div class="cyberpunk-header">
          <pre class="cyberpunk-art">─── ROLE SELECTION ───</pre>
          <p class="cyberpunk-message">"Choose your path, define your legend"</p>
        </div>
        <div class="role-selection-grid">${roleSelectionContent}</div>
      </div>`;
    
    new Dialog({
      title: "Select New Role",
      content: dialogContent,
      buttons: {
        select: {
          label: "Purchase Role",
          callback: (html) => {
            const selectedRole = html.find('.role-selection-card.selected');
            if (!selectedRole.length) { ui.notifications.warn("Please select a role!"); return; }
            const roleName = selectedRole.data('role-name');
            const cost = selectedRole.data('cost');
            if (cost > this.improvementPoints) { ui.notifications.error("Insufficient Improvement Points!"); return; }
            const roleData = this.availableRoles.find(r => r.name === roleName);
            this._purchaseNewRole(roleData, cost);
          }
        },
        cancel: { label: "Cancel" }
      },
      render: (html) => {
        html.find(".role-selection-card").on("click", function () {
          html.find(".role-selection-card").removeClass("selected");
          $(this).addClass("selected");
        });
      }
    }).render(true);
  }

  async _purchaseNewRole(roleData, cost) {
    const confirmMessage = `
      <p>Are you sure you want to purchase the <strong>${roleData.displayName}</strong> role?</p>
      <p><strong>Cost: ${cost} I.P.</strong></p>
      <p>This will add the ${roleData.ability} role ability at Rank 1.</p>`;
    
    new Dialog({
      title: "Confirm Role Purchase",
      content: confirmMessage,
      buttons: {
        yes: {
          label: "Yes",
          callback: async () => {
            try {
              const roleCompendium = game.packs.find(pack => 
                pack.documentName === "Item" && 
                (pack.metadata.label.toLowerCase().includes("role") || pack.metadata.name.toLowerCase().includes("role"))
              );
              if (!roleCompendium) { ui.notifications.error("Roles compendium not found. Cannot add role."); return; }
              const roleItems = await roleCompendium.getDocuments();
              const roles = roleItems.filter(item => item.type === "role");
              const matchedRole = roles.find(item => item.name.toLowerCase() === roleData.displayName.toLowerCase())
                || roles.find(item => item.name.toLowerCase() === roleData.name.toLowerCase())
                || roles.find(item => new RegExp(`\\b${roleData.displayName.toLowerCase()}\\b`).test(item.name.toLowerCase()));
              if (!matchedRole) { ui.notifications.error(`Role "${roleData.displayName}" not found in compendium. Available roles: ${roles.map(r => r.name).join(', ')}`); return; }
              const roleObject = matchedRole.toObject();
              if (roleObject.system) { roleObject.system.rank = 1; if (roleObject.system.value !== undefined) { roleObject.system.value = 1; } }
              await this.actor.createEmbeddedDocuments("Item", [roleObject]);
              await this.actor.deltaLedgerProperty("improvementPoints", -cost, `New Role: ${roleData.displayName}`);
              this.improvementPoints -= cost;
              this._createChatMessage(this.actor.name, `acquired new role <strong>${roleData.displayName}</strong>`, 1, this.actor.name);
              ui.notifications.info(`Successfully purchased ${roleData.displayName} role!`);
              this.render(true);
            } catch (error) {
              console.error("Role creation error:", error);
              ui.notifications.error(`Failed to create role: ${error.message}`);
            }
          }
        },
        no: { label: "No" }
      }
    }).render(true);
  }

  _scrollToCategory(categoryName) {
    if (categoryName === 'role-abilities-section') {
      const roleSection = this.element.find('.role-abilities-section');
      const roleCategoryTitle = this.element.find('.category-title[data-category="role-abilities"]');
      const roleCategory = this.element.find('.skill-category[data-category="role-abilities"]');
      roleCategoryTitle.removeClass('collapsed'); roleCategory.removeClass('collapsed');
      if (roleSection.length) { roleSection[0].scrollIntoView({behavior: 'smooth'}); }
    } else {
      const categoryElements = this.element.find('.category-title');
      for (let element of categoryElements) {
        if (element.textContent.trim().includes(categoryName)) {
          const $element = $(element); const category = $element.data('category');
          const $skillCategory = this.element.find(`.skill-category[data-category="${category}"]`);
          $element.removeClass('collapsed'); $skillCategory.removeClass('collapsed');
          element.scrollIntoView({behavior: 'smooth'});
          break;
        }
      }
    }
  }
}

// =====================================
// Header flavor-stat constants (Level pacing + Reputation rank titles)
// Only these two constants and their usages above were touched in this pass.
// =====================================
CharacterLevelUpApp.IP_PER_LEVEL = 500;

// Sub-ability points granted per rank of a role's main ability (default 1).
// Maker (Tech) grants 2 per rank, each in a different specialty (CRB p.147).
CharacterLevelUpApp.POINTS_PER_RANK = { Maker: 2 };

// Derived from CEMK quickhack rules (p.16): Interface Rank gates access to
// Simple/Standard/Difficult/Advanced Quickhacks (DV 6/8/10/12) at ranks 1/2/3/4,
// success = 1d10 + Interface > DV. Table = sum of (tier severity weight x success%)
// across unlocked tiers per rank, weights Simple=1 Standard=2 Difficult=4 Advanced=6
// (Advanced weighted highest for Puppet's save-or-lose lethality), scaled to a
// Rank-10 ceiling of 60 (matching Lawman). Indexed [rank-1].
CharacterLevelUpApp.INTERFACE_THREAT = [3, 7, 15, 24, 31, 38, 44, 50, 55, 60];

CharacterLevelUpApp.REPUTATION_RANKS = [
  { title: "Gonk",                 icon: "fas fa-user-slash" },   // Rep 0
  { title: "Fresh Face",           icon: "fas fa-user" },          // Rep 1
  { title: "Familiar Face",        icon: "fas fa-id-badge" },      // Rep 2
  { title: "Known Operator",       icon: "fas fa-address-card" },  // Rep 3
  { title: "Edgerunner",           icon: "fas fa-running" },       // Rep 4
  { title: "Veteran Edgerunner",   icon: "fas fa-medal" },         // Rep 5
  { title: "Street Legend",        icon: "fas fa-fire" },          // Rep 6
  { title: "On Rogue's Shortlist", icon: "fas fa-scroll" },        // Rep 7
  { title: "Elite Edgerunner",     icon: "fas fa-gem" },           // Rep 8
  { title: "Screamsheet Star",     icon: "fas fa-tv" },            // Rep 9
  { title: "Night City Legend",    icon: "fas fa-crown" },         // Rep 10
];

// Function to get user's owned characters
function getUserOwnedCharacters() {
  return game.actors.filter(actor => actor.type === "character" && actor.ownership[game.user.id] === 3);
}

// Function to render character selection dialog
async function renderCharacterSelectionDialog() {
  const ownedCharacters = getUserOwnedCharacters();
  if (ownedCharacters.length === 0) { return ui.notifications.error("You do not own any characters."); }
  
  const selectedToken = canvas.tokens.controlled[0];
  const selectedActor = selectedToken?.actor;
  
  if (ownedCharacters.length === 1 && (!selectedActor || selectedActor.id === ownedCharacters[0].id)) {
    return new CharacterLevelUpApp(ownedCharacters[0]).render(true);
  }
  
  let characterOptions = "";
  if (selectedActor && ownedCharacters.some(char => char.id === selectedActor.id)) {
    const improvementPoints = selectedActor.system.improvementPoints?.value || 0;
    characterOptions += `
      <div class="character-card selectable selected-token" data-actor-id="${selectedActor.id}" data-name="${selectedActor.name.toLowerCase()}">
        <div class="character-info">
          <img src="${selectedActor.img}" alt="${selectedActor.name}" class="character-portrait">
          <div class="character-details">
            <strong>${selectedActor.name}</strong> <span class="selected-indicator">(Selected Token)</span><br>
            <span class="ip-display">Available IP: ${improvementPoints}</span>
          </div>
        </div>
      </div>`;
  }
  
  ownedCharacters.forEach(char => {
    if (selectedActor && char.id === selectedActor.id) return;
    const improvementPoints = char.system.improvementPoints?.value || 0;
    characterOptions += `
      <div class="character-card selectable" data-actor-id="${char.id}" data-name="${char.name.toLowerCase()}">
        <div class="character-info">
          <img src="${char.img}" alt="${char.name}" class="character-portrait">
          <div class="character-details">
            <strong>${char.name}</strong><br>
            <span class="ip-display">Available IP: ${improvementPoints}</span>
          </div>
        </div>
      </div>`;
  });
  
  const dialogContent = `
    ${style}
    <div class="character-selection-container">
      <pre class="ascii-art">
    ███████╗███████╗██╗     ███████╗ ██████╗████████╗
    ██╔════╝██╔════╝██║     ██╔════╝██╔════╝╚══██╔══╝
    ███████╗█████╗  ██║     █████╗  ██║        ██║   
    ╚════██║██╔══╝  ██║     ██╔══╝  ██║        ██║   
    ███████║███████╗███████╗███████╗╚██████╗   ██║   
    ╚══════╝╚══════╝╚══════╝╚══════╝ ╚═════╝   ╚═╝   
      </pre>
      <p class="selection-message">"Choose your character to upgrade"</p>
      <div class="character-search-container">
        <input type="text" id="character-search" placeholder="Search characters..." class="character-search-input">
        <i class="fas fa-search character-search-icon"></i>
      </div>
      <div class="characters-container">${characterOptions}</div>
    </div>`;
  
  return new Promise((resolve) => {
    new Dialog({
      title: "Select Character",
      content: dialogContent,
      buttons: {
        select: {
          label: "Select Character",
          callback: async (html) => {
            const selectedCard = html.find('.character-card.selected:visible');
            if (!selectedCard.length) { ui.notifications.warn("Please select a character!"); return renderCharacterSelectionDialog().then(resolve); }
            const actorId = selectedCard.data('actor-id');
            const selectedActor = game.actors.get(actorId);
            resolve(new CharacterLevelUpApp(selectedActor).render(true));
          }
        },
        cancel: { label: "Cancel", callback: () => resolve(null) }
      },
      render: (html) => {
        html.find(".character-card").on("click", function () { html.find(".character-card").removeClass("selected"); $(this).addClass("selected"); });
        const selectedTokenCard = html.find('.selected-token');
        if (selectedTokenCard.length) { selectedTokenCard.addClass('selected'); }
        html.find('#character-search').on('input', function() {
          const searchTerm = $(this).val().toLowerCase();
          html.find('.character-card').each(function() {
            const characterName = $(this).data('name');
            if (characterName.includes(searchTerm)) { $(this).show(); } else { $(this).hide(); }
          });
        });
      },
      default: "select"
    }).render(true);
  });
}

// Start the macro
renderCharacterSelectionDialog();