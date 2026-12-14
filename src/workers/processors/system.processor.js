const systemViewModel = require("../../viewmodels/system.viewmodel");

module.exports = {
  heartbeat: () => systemViewModel.recordWorkerHeartbeat(),
};
