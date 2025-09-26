/**
 * Main Cloud Functions entry point
 * Exports both old and new model functions for load testing comparison
 */

// Old model functions
const oldModel = require('./old-model');
const newModel = require('./new-model');

// Export old model functions
exports.oldCreateChat = oldModel.createChat;
exports.oldJoinChat = oldModel.joinChat;
exports.oldUpdateRead = oldModel.updateRead;
exports.oldSendMessage = oldModel.sendMessage;

// Export new model functions
exports.newCreateChat = newModel.createChat;
exports.newJoinChat = newModel.joinChat;
exports.newUpdateRead = newModel.updateRead;
exports.newSendMessage = newModel.sendMessage;
