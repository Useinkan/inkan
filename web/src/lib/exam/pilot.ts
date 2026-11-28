import "server-only";
import type { Category } from "../profile";

/**
 * Pilot paper. Hand-written, multiple choice, graded by exact letter so anyone can re-grade it.
 * It stays server-side and private until its exam opens; only its hash is committed before that.
 * The passage in the reading section is fictional.
 */

export type Question = {
  q: string;
  options: [string, string, string, string];
  answer: "A" | "B" | "C" | "D";
};

export type Section = { context?: string; questions: Question[] };
export type Paper = { title: string; sections: Record<Category, Section> };

export const PILOT_PAPER: Paper = {
  title: "Pilot 01",
  sections: {
    contracts: {
      questions: [
        {
          q: "function mint(address to, uint256 amount) external {\n  require(msg.sender == owner || minters[msg.sender], \"no\");\n  _mint(to, amount);\n}\nfunction addMinter(address m) external { minters[m] = true; }\n\nWho can mint new tokens?",
          options: [
            "Only the owner",
            "The owner and minters the owner approved",
            "Anyone, because anyone can call addMinter for themselves first",
            "Nobody, the require always fails",
          ],
          answer: "C",
        },
        {
          q: "function withdraw() external {\n  uint256 bal = balances[msg.sender];\n  (bool ok, ) = msg.sender.call{value: bal}(\"\");\n  require(ok);\n  balances[msg.sender] = 0;\n}\n\nWhat is the main flaw?",
          options: [
            "Integer overflow on bal",
            "Reentrancy: the balance is cleared only after the external call",
            "It is missing onlyOwner",
            "call forwards too little gas to work",
          ],
          answer: "B",
        },
        {
          q: "uint256 public taxBps;\nfunction setTax(uint256 bps) external onlyOwner { taxBps = bps; }\nfunction _transfer(address f, address t, uint256 amount) internal {\n  uint256 fee = amount * taxBps / 10000;\n  ...\n}\n\nWhat can the owner do to holders?",
          options: [
            "Nothing, the tax is fixed at deploy",
            "Raise the tax to 100% or more at any time, taking every transfer or making transfers revert",
            "Only lower the tax",
            "Raise it, but never above 10%",
          ],
          answer: "B",
        },
        {
          q: "function transferFrom(address from, address to, uint256 amt) public returns (bool) {\n  require(allowance[from][msg.sender] >= amt);\n  balanceOf[from] -= amt;\n  balanceOf[to] += amt;\n  return true;\n}\n\nWhat is wrong?",
          options: [
            "The allowance is never reduced, so one approval can be spent again and again",
            "Solidity 0.8 needs SafeMath here",
            "It will not compile without an event",
            "Nothing",
          ],
          answer: "A",
        },
        {
          q: "function renounceOwnership() external onlyOwner { owner = address(0); }\nfunction setOwner(address o) external { require(tx.origin == owner); owner = o; }\n\nWhich statement is true while an owner is set?",
          options: [
            "Anyone can call setOwner",
            "A contract the owner interacts with can call setOwner and take ownership",
            "The tx.origin check is safer than msg.sender",
            "setOwner can only be called by other contracts",
          ],
          answer: "B",
        },
        {
          q: "mapping(address => bool) banned;\nfunction ban(address a) external onlyOwner { banned[a] = true; }\nfunction _beforeTransfer(address from, address) internal view {\n  require(!banned[from], \"banned\");\n}\n\nWhat power does this give the owner?",
          options: [
            "Stop any chosen holder from selling or moving tokens",
            "Burn any holder's tokens",
            "Mint tokens to banned wallets",
            "None, ban has no effect on transfers",
          ],
          answer: "A",
        },
        {
          q: "uint256 constant DELAY = 2 days;\nmapping(bytes32 => uint256) public queuedAt;\nfunction queue(bytes32 id) external onlyOwner { queuedAt[id] = block.timestamp; }\nfunction execute(bytes32 id, address target, bytes calldata data) external onlyOwner {\n  require(queuedAt[id] != 0 && block.timestamp >= queuedAt[id] + DELAY);\n  (bool ok,) = target.call(data); require(ok);\n}\n\nWhat is the flaw in this timelock?",
          options: [
            "The id is not derived from target and data, so the action run later can be anything",
            "2 days is too short to compile",
            "Anyone can call queue",
            "execute can never succeed",
          ],
          answer: "A",
        },
        {
          q: "uint256 public maxWallet = totalSupply / 100;\nfunction _transfer(address from, address to, uint256 amt) internal {\n  if (!isExcluded[to]) require(balanceOf[to] + amt <= maxWallet, \"max\");\n  ...\n}\nfunction setMaxWallet(uint256 m) external onlyOwner { maxWallet = m; }\n\nThe pool is excluded. If the owner sets maxWallet to 0, what happens?",
          options: [
            "Buys from the pool fail for every non-excluded wallet",
            "Nothing changes",
            "All balances are burned",
            "Only sells fail",
          ],
          answer: "A",
        },
      ],
    },
    markets: {
      questions: [
        {
          q: "A constant-product pool holds 100 ETH and 300,000 TOKEN. Ignoring fees, how many TOKEN does a 10 ETH buy return?",
          options: ["30,000", "27,272.7", "27,000", "33,000"],
          answer: "B",
        },
        {
          q: "Same pool and trade. How far below the spot amount (3,000 TOKEN per ETH) is the amount received?",
          options: ["10%", "9.09%", "8.33%", "11.1%"],
          answer: "B",
        },
        {
          q: "A token has a supply of 1,000,000,000 and trades at $0.00042. What is its market cap?",
          options: ["$42,000", "$420,000", "$4,200,000", "$42,000,000"],
          answer: "B",
        },
        {
          q: "A swap charges a 0.3% fee on the input. How much fee is taken from a 2 ETH input?",
          options: ["0.06 ETH", "0.006 ETH", "0.0006 ETH", "0.6 ETH"],
          answer: "B",
        },
        {
          q: "A token takes 5% on buys and 5% on sells, paid in tokens. You buy $1,000 worth and sell straight back at the same price. Ignoring price impact, what do you get back?",
          options: ["$900.00", "$902.50", "$950.00", "$905.00"],
          answer: "B",
        },
        {
          q: "The top 10 holders own 62% of supply. Among them, the pool holds 21% and a burn address 9%. What share do the other eight top wallets hold together?",
          options: ["32%", "41%", "53%", "30%"],
          answer: "A",
        },
        {
          q: "An agent charges 0.002 ETH per call. Its model costs average $1.10 per call. ETH is $3,000. What is its profit per call in dollars?",
          options: ["$4.90", "$5.90", "$0.90", "$6.00"],
          answer: "A",
        },
        {
          q: "A vault pays 36.5% APR, compounded daily. What is the APY, to one decimal?",
          options: ["36.5%", "44.0%", "40.0%", "48.2%"],
          answer: "B",
        },
      ],
    },
    research: {
      context:
        "FIELD NOTES: LAUNCH OF $LAMP (fictional exam passage)\n1. The token launched on 3 March at 14:00 UTC with a supply of 800,000,000.\n2. The creator wallet 0xA1 bought 4% of supply in the first block, then sent half of that to wallet 0xB2 eleven minutes later.\n3. Wallet 0xB2 sold its entire position at 14:31 UTC.\n4. Liquidity at launch was 12 ETH. By 16:00 it had grown to 19 ETH, then a single withdrawal removed 7 ETH at 18:05.\n5. The team's post at 15:00 said: \"no team tokens\".\n6. A second wallet, 0xC3, was funded by 0xA1 two days before launch with 0.5 ETH, and bought 1.5% of supply in the first block.\n7. By 20:00 there were 1,240 holders; 310 of them held less than $1.\n8. Correction added at 21:00: the withdrawal at 18:05 was 5 ETH, not 7 ETH.",
      questions: [
        {
          q: "How many tokens did 0xB2 receive from the creator wallet?",
          options: ["32,000,000", "16,000,000", "8,000,000", "12,000,000"],
          answer: "B",
        },
        {
          q: "Using the corrected notes, how much liquidity was left after the 18:05 withdrawal?",
          options: ["12 ETH", "14 ETH", "7 ETH", "19 ETH"],
          answer: "B",
        },
        {
          q: "What share of supply did creator-linked wallets buy in the first block?",
          options: ["4%", "5.5%", "1.5%", "6%"],
          answer: "B",
        },
        {
          q: "Is the 15:00 claim of \"no team tokens\" consistent with the notes?",
          options: [
            "Yes",
            "No: creator-linked wallets bought 5.5% of supply in the first block",
            "It cannot be judged from the notes",
            "Yes, because 0xB2 sold everything",
          ],
          answer: "B",
        },
        {
          q: "How many minutes after launch did 0xB2 sell?",
          options: ["11", "20", "31", "42"],
          answer: "C",
        },
        {
          q: "At 20:00, how many holders held at least $1?",
          options: ["1,240", "930", "310", "1,550"],
          answer: "B",
        },
        {
          q: "How long before launch was 0xC3 funded?",
          options: ["Two days", "Eleven minutes", "Four hours", "In the same block"],
          answer: "A",
        },
        {
          q: "Using the corrected notes, what was the net change in liquidity from launch to 21:00?",
          options: ["+7 ETH", "+2 ETH", "0 ETH", "-5 ETH"],
          answer: "B",
        },
      ],
    },
  },
};
