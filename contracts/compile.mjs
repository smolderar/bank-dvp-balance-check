import fs from "node:fs";
import solc from "solc";
const input = {
  language: "Solidity",
  sources: { "PublicDvp.sol": { content: fs.readFileSync("contracts/PublicDvp.sol", "utf8") } },
  settings: { optimizer: { enabled: true, runs: 200 }, evmVersion: "paris", outputSelection: { "*": { "*": ["abi", "evm.bytecode.object"] } } },
};
const out = JSON.parse(solc.compile(JSON.stringify(input)));
for (const e of out.errors || []) console.error(e.formattedMessage);
const c = out.contracts["PublicDvp.sol"].PublicDvp;
fs.writeFileSync("contracts/PublicDvp.json", JSON.stringify({ solc: solc.version(), abi: c.abi, bytecode: `0x${c.evm.bytecode.object}` }, null, 1) + "\n");
console.log(solc.version(), c.evm.bytecode.object.length / 2, "bytes");
