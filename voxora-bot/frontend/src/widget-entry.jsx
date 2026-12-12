import React from 'react';
import ReactDOM from 'react-dom/client';
import EmbeddableWidget from './components/EmbeddableWidget';
import './index.css';


// Initialize container placement anchor elements automatically
const mountingAnchorId = 'livepos-chat-widget-root';
let targetRootElement = document.getElementById(mountingAnchorId);

if (!targetRootElement) {
  targetRootElement = document.createElement('div');
  targetRootElement.id = mountingAnchorId;
  document.body.appendChild(targetRootElement);
}

// Locate script configuration tag to parse data parameters
const runningScriptTag = document.currentScript || document.querySelector('script[data-agent-id]');

// Default variables
let loadedAgentId = "default-local-agent-id";
let parsedHostUrl = "http://localhost:3001";
let defaultMode = "";
let autoOpen = "false";
let primaryColor = "#3b82f6";
let botName = "";
let botAvatar = "";
let welcomeMessage = "";
let position = "bottom-right";

if (runningScriptTag) {
  loadedAgentId = runningScriptTag.getAttribute('data-agent-id') || loadedAgentId;
  parsedHostUrl = runningScriptTag.getAttribute('data-host-url') || parsedHostUrl;
  
  // Local development override: if running on localhost but data-host-url points to production, auto-route to current origin
  if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
    if (parsedHostUrl && parsedHostUrl.includes('voxora.com')) {
      parsedHostUrl = window.location.origin;
    }
  }

  defaultMode = runningScriptTag.getAttribute('data-default-mode') || defaultMode;
  autoOpen = runningScriptTag.getAttribute('data-auto-open') || autoOpen;
  primaryColor = runningScriptTag.getAttribute('data-primary-color') || primaryColor;
  botName = runningScriptTag.getAttribute('data-bot-name') || botName;
  botAvatar = runningScriptTag.getAttribute('data-bot-avatar') || botAvatar;
  welcomeMessage = runningScriptTag.getAttribute('data-welcome-message') || welcomeMessage;
  position = runningScriptTag.getAttribute('data-position') || position;
}

console.log(`====================================================`);
console.log(` 🤖 Voxora Embeddable Automation Bundle Mounted     `);
console.log(` Target Agent Routing Vector: ${loadedAgentId}       `);
console.log(` Target Host Core Endpoint: ${parsedHostUrl}        `);
console.log(` Default Mode Preference: ${defaultMode || 'none'}   `);
console.log(` Auto Open Active: ${autoOpen}                      `);
console.log(` Theme Primary Color: ${primaryColor}              `);
console.log(`====================================================`);

// Attach Shadow DOM for style isolation
const shadowRoot = targetRootElement.attachShadow({ mode: 'open' });

// Create a container inside the Shadow DOM for React to mount to
const reactContainer = document.createElement('div');
reactContainer.id = 'voxora-shadow-container';
shadowRoot.appendChild(reactContainer);

// Automatically load the stylesheet dynamically relative to the script's source URL
const stylesheetLink = document.createElement('link');
stylesheetLink.rel = 'stylesheet';

if (runningScriptTag && runningScriptTag.src) {
  // Replace build.min.js with build.style.css to resolve correct hosting asset path
  stylesheetLink.href = runningScriptTag.src.replace('build.min.js', 'build.style.css');
} else {
  stylesheetLink.href = `${parsedHostUrl}/public/build.style.css`;
}

// Mount React only once the stylesheet has actually loaded (or definitively failed/timed out),
// so the widget never flashes/renders fully unstyled inside the Shadow DOM.
const mountWidget = () => {
  const rootInstance = ReactDOM.createRoot(reactContainer);
  rootInstance.render(
    <React.StrictMode>
      <EmbeddableWidget
        hostUrl={parsedHostUrl}
        agentId={loadedAgentId}
        defaultMode={defaultMode}
        autoOpen={autoOpen === 'true'}
        primaryColor={primaryColor}
        botName={botName}
        botAvatar={botAvatar}
        welcomeMessage={welcomeMessage}
        position={position}
      />
    </React.StrictMode>
  );
};

let mounted = false;
const mountOnce = () => {
  if (mounted) return;
  mounted = true;
  mountWidget();
};

stylesheetLink.onload = mountOnce;
stylesheetLink.onerror = () => {
  console.error(`🚨 Voxora Widget: failed to load stylesheet at ${stylesheetLink.href}. Widget will render unstyled.`);
  mountOnce();
};
// Safety net in case onload never fires (e.g. cached response edge cases)
setTimeout(mountOnce, 2000);

shadowRoot.appendChild(stylesheetLink);
