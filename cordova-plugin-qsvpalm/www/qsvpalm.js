var exec = require('cordova/exec');

/** Runs a native action; a failure arrives as an Error with a code. */
function call(action, args) {
  return new Promise(function (resolve, reject) {
    exec(resolve, function (e) { reject(toError(e)); }, 'Qsvpalm', action, args || []);
  });
}

function toError(e) {
  var error = new Error((e && e.message) || String(e));
  error.code = (e && e.code) || 'unknown';
  return error;
}

module.exports = {
  applicationId: function () { return call('applicationId'); },
  create: function (license) { return call('create', [license]); },
  analyzePhoto: function (path, maxEdge) { return call('analyzePhoto', [path, maxEdge || 1600]); },
  extractFrame: function (wantSharpness, minSharpness) {
    return call('extractFrame', [!!wantSharpness, minSharpness || 0]);
  },
  releaseFrame: function () { return call('releaseFrame'); },
  scores: function (probe, templates) { return call('scores', [probe, templates]); },
  verify: function (first, second) {
    return call('scores', [first, [second]]).then(function (s) { return s[0]; });
  },
  /** Shows the preview behind the page. onFrame gets one frame until releaseFrame(). */
  startCamera: function (options) {
    var fail = options.onError || function () {};
    exec(
      function (event) {
        if (event.error) fail(new Error(event.error));
        else options.onFrame(event);
      },
      function (e) { fail(toError(e)); },
      'Qsvpalm', 'cameraStart', [options.facing || 'back']
    );
  },
  stopCamera: function () { return call('cameraStop'); }
};
