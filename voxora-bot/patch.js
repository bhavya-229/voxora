const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, 'frontend/src/components/EmbeddableWidget.jsx');
let content = fs.readFileSync(file, 'utf8');

// Replace the root div className
content = content.replace(
  '<div className="font-sans w-screen h-screen">',
  '<div className="font-sans fixed inset-0 pointer-events-none z-[999999]">\\n      <div className="w-full h-full relative pointer-events-none">'
);

// We need to wrap the inner content
content = content.replace(
  '{isOpen && (',
  `{isOpen && (\\n        <div className={\`fixed \${position === 'bottom-left' ? 'left-6' : 'right-6'} bottom-6 w-[380px] h-[650px] max-h-[calc(100vh-48px)] max-w-[calc(100vw-48px)] pointer-events-auto z-[999999] transition-all duration-300 ease-in-out\`}>`
);

content = content.replace(
  '          ) : (\\n            <div className="w-full h-full bg-white',
  '          ) : (\\n            <div className="w-full h-full bg-white pointer-events-auto'
);

// Close the div we added for isOpen
content = content.replace(
  '          )}\\n        </>\\n      )}',
  '          )}\\n        </div>\\n      )}'
);

// Close the extra div we added at the root
content = content.replace(
  '    </div>\\n  );\\n};\\n\\nexport default EmbeddableWidget;',
  '        </div>\\n    </div>\\n  );\\n};\\n\\nexport default EmbeddableWidget;'
);

// Make the launchers pointer-events-auto
content = content.replace(
  '<div className={`fixed bottom-6 ${position === \\'bottom-left\\' ? \\'left-6\\' : \\'right-6\\'} flex flex-col items-end gap-3 z-[99999] animate-fade-in`}>',
  '<div className={`fixed bottom-6 ${position === \\'bottom-left\\' ? \\'left-6\\' : \\'right-6\\'} flex flex-col items-end gap-3 z-[99999] animate-fade-in pointer-events-auto`}>'
);

fs.writeFileSync(file, content);
console.log('Patched EmbeddableWidget.jsx');
