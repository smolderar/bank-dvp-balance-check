// Copies the finished local Private Network runs to this branch, unchanged, from the branch where the runner saved them (private-network).
// The full output of every task stays there: local/run-1/output.txt and so on.
import { execSync } from "node:child_process";

const git = (cmd) => execSync(`git ${cmd}`, { stdio: "inherit" });
git("fetch origin private-network");
for (const dir of ["run-1", "run-2", "run-3", "operator-view"])
  for (const file of ["steps.txt", "hub.json", "balances.txt", ...(dir === "operator-view" ? ["audit-details.json"] : [])]) git(`checkout origin/private-network -- local/${dir}/${file}`);
