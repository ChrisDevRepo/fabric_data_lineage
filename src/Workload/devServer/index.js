/**
 * DevServer APIs index file
 * Exports all API routers for the dev server
 */

const manifestApi = require('./manifestApi');

/**
 * Register all dev server APIs with an Express application
 * @param {object} app Express application
 */
function registerDevServerApis(app) {
  console.log('*** Mounting Manifest API ***');
  app.use('/', manifestApi);
}

function registerDevServerComponents() {
  // Placeholder for future dev server components
}

module.exports = {
  manifestApi,
  registerDevServerApis,
  registerDevServerComponents
};
