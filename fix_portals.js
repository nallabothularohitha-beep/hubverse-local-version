const fs = require('fs');

function applyPortals(filePath) {
    let code = fs.readFileSync(filePath, 'utf8');

    // Make sure createPortal is imported
    if (!code.includes('import { createPortal }')) {
        code = code.replace('import React', 'import { createPortal } from "react-dom";\nimport React');
    }

    // Replace starts
    code = code.replace('{showAdminModal && (', '{showAdminModal && createPortal(');
    code = code.replace('{showCreateModal && (', '{showCreateModal && createPortal(');
    code = code.replace('{showQRScanner && (', '{showQRScanner && createPortal(');
    code = code.replace('{showMyActivityModal && (', '{showMyActivityModal && createPortal(');

    // Replace ends
    code = code.replace(
        '          </div>\n        </div>\n      )}\n      {showCreateModal',
        '          </div>\n        </div>\n      , document.body)}\n      {showCreateModal'
    );

    code = code.replace(
        '          </div>\n        </div>\n      )}\n      {/* ════════ QR SCANNER MODAL ════════ */}',
        '          </div>\n        </div>\n      , document.body)}\n      {/* ════════ QR SCANNER MODAL ════════ */}'
    );

    code = code.replace(
        '          </div>\n        </div>\n      )}\n\n      {/* ── MY ACTIVITY HISTORY MODAL ── */}',
        '          </div>\n        </div>\n      , document.body)}\n\n      {/* ── MY ACTIVITY HISTORY MODAL ── */}'
    );

    code = code.replace(
        '          </div>\n        </div>\n      )}\n    </div>\n  );\n}',
        '          </div>\n        </div>\n      , document.body)}\n    </div>\n  );\n}'
    );

    fs.writeFileSync(filePath, code);
    console.log('Fixed', filePath);
}

applyPortals('c:/Users/dheer/Desktop/hubverse-local-version/frontend/src/pages/AdminConsole/AdminConsole.jsx');
applyPortals('c:/Users/dheer/Desktop/hubverse-local-version/frontend/src/pages/SuperAdminConsole/SuperAdminConsole.jsx');
