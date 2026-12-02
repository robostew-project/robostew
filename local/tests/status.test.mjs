// SPDX-License-Identifier: Apache-2.0
import test from "node:test";
import assert from "node:assert/strict";
import { readFile, mkdtemp, writeFile, chmod, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
const exec=promisify(execFile),root=new URL("../../",import.meta.url).pathname;
test("status refuses a different instance/port before requesting dashboard data",async context=>{
  const dir=await mkdtemp(join(tmpdir(),"robostew-status-"));
  context.after(()=>rm(dir,{recursive:true,force:true}));
  await writeFile(join(dir,"docker"),'#!/bin/sh\ncase "$1" in ps) printf "%s" "$ROBOSTEW_TEST_CONTAINER";; *) exit 0;; esac\n');
  await writeFile(join(dir,"curl"),'#!/bin/sh\nprintf called >> "$ROBOSTEW_TEST_LOG"\nprintf "{\\"state\\":\\"running\\"}"\n');
  await chmod(join(dir,"docker"),0o755);await chmod(join(dir,"curl"),0o755);
  const env={...process.env,ROBOSTEW_INSTANCE:"robostew-v020",ROBOSTEW_PORT:"8080",PATH:dir+":"+process.env.PATH,ROBOSTEW_TEST_CONTAINER:"",ROBOSTEW_TEST_LOG:join(dir,"requests")};
  await assert.rejects(exec(root+"robostew",["status"],{env,cwd:root}),e=>/Selected instance is not running/.test(e.stderr));
  await assert.rejects(readFile(join(dir,"requests")));
  const result=await exec(root+"robostew",["status"],{env:{...env,ROBOSTEW_TEST_CONTAINER:"owned"},cwd:root});
  assert.match(result.stdout,/running/);assert.equal(await readFile(join(dir,"requests"),"utf8"),"called");
});
