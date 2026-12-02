// SPDX-License-Identifier: Apache-2.0

import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { chmod, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import test from "node:test";

const execFileAsync = promisify(execFile);
const root = path.resolve(import.meta.dirname, "../..");

async function mockEnvironment(context, imageRemovalFails = false) {
  const directory = await mkdtemp(path.join(tmpdir(), "robostew-purge-"));
  context.after(() => rm(directory, { recursive: true, force: true }));
  const log = path.join(directory, "docker.log");
  const imageState = path.join(directory, "image-present");
  const storeImageState = path.join(directory, "store-image-present");
  await writeFile(imageState, "present\n");
  await writeFile(storeImageState, "present\n");
  const docker = path.join(directory, "docker");
  const curl = path.join(directory, "curl");
  await writeFile(docker, `#!/bin/sh
printf '%s\\n' "$*" >> "$ROBOSTEW_DOCKER_LOG"
case "$1" in
  compose|info|ps) exit 0 ;;
  volume|network)
    if [ "$ROBOSTEW_RESOURCE_MISMATCH" = "true" ] && [ "$3" = "robostew-v020-data" ]; then
      printf 'different-project\\\\n'
      exit 0
    fi
    exit 1 ;;
  image)
    image_state="$ROBOSTEW_IMAGE_STATE"
    case "$3" in */state-store:*) image_state="$ROBOSTEW_STORE_IMAGE_STATE";; esac
    if [ "$2" = "inspect" ]; then
      [ -f "$image_state" ] || exit 1
      if [ "$4" = "--format" ]; then
        if [ "$ROBOSTEW_IMAGE_MISMATCH" = "true" ]; then printf 'false|other|other'; exit 0; fi
        case "$3" in */state-store:*) component=state-store;; *) component=control-plane;; esac
        printf 'true|robostew-v020|%s' "$component"
      fi
      exit 0
    fi
    if [ "$2" = "rm" ]; then
      if [ "$ROBOSTEW_IMAGE_REMOVE_FAIL" = "true" ]; then exit 1; fi
      if [ "$ROBOSTEW_STORE_REMOVE_FAIL" = "true" ] && [ "$image_state" = "$ROBOSTEW_STORE_IMAGE_STATE" ]; then exit 1; fi
      /bin/rm -f "$image_state"
      exit 0
    fi
    ;;
esac
exit 1
`);
  await writeFile(curl, "#!/bin/sh\nexit 0\n");
  await Promise.all([chmod(docker, 0o755), chmod(curl, 0o755)]);
  return {
    directory,
    log,
    env: {
      ...process.env,
      ROBOSTEW_INSTANCE: "robostew-v020",
      ROBOSTEW_PORT: "8080",
      ROBOSTEW_RESOURCE_MISMATCH: "false",
      ROBOSTEW_IMAGE_MISMATCH: "false",
      ROBOSTEW_STORE_REMOVE_FAIL: "false",
      PATH: `${directory}:${process.env.PATH}`,
      ROBOSTEW_DOCKER_LOG: log,
      ROBOSTEW_IMAGE_STATE: imageState,
      ROBOSTEW_STORE_IMAGE_STATE: storeImageState,
      ROBOSTEW_IMAGE_REMOVE_FAIL: String(imageRemovalFails),
    },
  };
}

test("purge removes only the exact RoboStew local image", async (context) => {
  const mock = await mockEnvironment(context);
  const result = await execFileAsync(path.join(root, "robostew"), ["uninstall", "--purge"], { cwd: root, env: mock.env });
  const log = await readFile(mock.log, "utf8");
  assert.match(result.stdout, /local images were purged/);
  assert.match(log, /compose --project-name robostew-v020 --file .*compose\.yaml down --volumes/);
  assert.match(log, /image rm robostew-v020\/control-plane:0\.2\.0/);
  assert.match(log, /image rm robostew-v020\/state-store:0\.2\.0/);
  assert.match(log, /volume inspect robostew-v020-credentials/);
  assert.doesNotMatch(log, /system prune|volume prune|image prune|--force/);
  assert.doesNotMatch(log, /valkey\/|node:22|alpine@sha256/);
});

test("purge fails clearly when another container holds the local image", async (context) => {
  const mock = await mockEnvironment(context, true);
  await assert.rejects(
    execFileAsync(path.join(root, "robostew"), ["uninstall", "--purge"], { cwd: root, env: mock.env }),
    (error) => error.code === 1 && /Local image is used elsewhere; it was not forcibly removed/.test(error.stderr),
  );
});
test("purge does not force removal when the second owned image is held",async context=>{
  const mock=await mockEnvironment(context);
  await assert.rejects(execFileAsync(path.join(root,"robostew"),["uninstall","--purge"],
    {cwd:root,env:{...mock.env,ROBOSTEW_STORE_REMOVE_FAIL:"true"}}),
    error=>/not forcibly removed/.test(error.stderr));
  assert.equal(await readFile(mock.env.ROBOSTEW_STORE_IMAGE_STATE,"utf8"),"present\n");
  await assert.rejects(readFile(mock.env.ROBOSTEW_IMAGE_STATE));
});
test("ownership collision prevents bootstrap and destructive cleanup",async context=>{
  const mock=await mockEnvironment(context);
  const env={...mock.env,ROBOSTEW_RESOURCE_MISMATCH:"true"};
  for(const args of [["start"],["uninstall","--purge"]])
    await assert.rejects(execFileAsync(path.join(root,"robostew"),args,{cwd:root,env}),
      error=>error.code===1&&/Resource-name collision/.test(error.stderr));
  const log=await readFile(mock.log,"utf8");
  assert.doesNotMatch(log,/compose .* build|bootstrap| down|image rm/);
});
test("unverified image tags cannot be overwritten or purged",async context=>{
  const mock=await mockEnvironment(context);
  const env={...mock.env,ROBOSTEW_IMAGE_MISMATCH:"true"};
  for(const args of [["start"],["uninstall","--purge"]])
    await assert.rejects(execFileAsync(path.join(root,"robostew"),args,{cwd:root,env}),
      error=>error.code===1&&/unverified image/.test(error.stderr));
  const log=await readFile(mock.log,"utf8");
  assert.doesNotMatch(log,/compose .* build|bootstrap| down|image rm/);
});
