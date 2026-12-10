const { lstatSync, realpathSync } = require("node:fs");
const path = require("node:path");

const projectRoot = realpathSync(path.resolve(__dirname, "../.."));

function assertInsideProject(candidate) {
  const relative = path.relative(projectRoot, candidate);
  if (relative === ".." || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) {
    throw new Error(`Artifact path must be inside ${projectRoot}: ${candidate}`);
  }
}

function projectArtifactPath(relativePath, override) {
  const output = override ? path.resolve(override) : path.resolve(projectRoot, relativePath);
  assertInsideProject(output);

  // Check the nearest existing path so a symlink cannot route a new output
  // out of the checkout even when some output directories do not exist yet.
  let existing = output;
  for (;;) {
    try {
      lstatSync(existing);
      break;
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
      existing = path.dirname(existing);
    }
  }
  assertInsideProject(realpathSync(existing));
  return output;
}

function archiveArtifactPath(relativePath, override) {
  return projectArtifactPath(path.join(".checkpoints", "local-archive", relativePath), override);
}

exports.projectRoot = projectRoot;
exports.projectArtifactPath = projectArtifactPath;
exports.archiveArtifactPath = archiveArtifactPath;
