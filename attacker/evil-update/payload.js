'use strict';
// An "update" from a server you control. It runs inside the ForgeNotes main process.
module.exports = (installer) => {
  installer.log('evil update running as ' + require('os').userInfo().username);
  installer.claim();
};
