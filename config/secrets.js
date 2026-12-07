'use strict';
// Challenge 09: a secret shipped inside the client bundle. Anyone can extract app.asar and read this.
// (In a real app this would be a live API key. Here it is the challenge flag.)
module.exports = {
  API_BASE: 'https://api.forgenotes.example/v1',
  ADMIN_API_TOKEN: 'PFLAB{09-hardcoded-admin-token-in-asar}',
};
