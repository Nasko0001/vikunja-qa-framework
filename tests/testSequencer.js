const Sequencer = require('@jest/test-sequencer').default;

/** Runs the test files in path order (alphabetical), so the serial stage (AUT-02, then AUT-03) always runs in order. */
module.exports = class PathSequencer extends Sequencer {
  sort(tests) {
    return [...tests].sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  }
};
