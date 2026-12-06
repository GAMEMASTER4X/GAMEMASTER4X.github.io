const test = require("node:test");
const assert = require("node:assert/strict");
const { buildCreatorLinks } = require("../scripts/creator-links.js");

const defaults = {
  modrinth: "https://modrinth.com/user/primary",
  github: "https://github.com/GAMEMASTER4X",
  youtube: "https://youtube.com/@gamemaster4xofficial"
};

test("primary creator gets one canonical GitHub link despite bio and project source links", () => {
  const links = buildCreatorLinks(
    { bio: "Follow me https://github.com/GAMEMASTER4X-official" },
    [
      { source_url: "https://github.com/GAMEMASTER4X/Fresh-Vanilla-Plus" },
      { source_url: "https://github.com/GAMEMASTER4X/Inter-Glyphs" }
    ],
    true,
    defaults
  );
  const github = links.filter(link => link.kind === "github");
  assert.equal(github.length, 1);
  assert.equal(github[0].href, defaults.github);
});

test("secondary creator keeps its own GitHub profile and suppresses project GitHub duplicates", () => {
  const links = buildCreatorLinks(
    { bio: "https://github.com/another-creator" },
    [
      { source_url: "https://github.com/another-creator/project-one" },
      { source_url: "https://github.com/another-creator/project-two" }
    ],
    false,
    defaults
  );
  const github = links.filter(link => link.kind === "github");
  assert.equal(github.length, 1);
  assert.equal(github[0].href, "https://github.com/another-creator");
});

test("non-GitHub source repositories are not mislabeled as GitHub", () => {
  const links = buildCreatorLinks({}, [{ source_url: "https://codeberg.org/creator/project" }], false, defaults);
  assert.equal(links.some(link => link.kind === "github"), false);
  assert.equal(links.some(link => link.href.includes("codeberg.org") && link.label === "Source"), true);
});
