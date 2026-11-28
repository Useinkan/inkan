import { parseAbi } from "viem";

export const registryAbi = parseAbi([
  "struct Agent { address owner; address vault; bytes32 profile; uint64 registeredAt; bool revoked; }",
  "struct Exam { bytes32 paperHash; uint64 committedAt; uint64 opensAt; bytes32 resultsRoot; uint64 gradedAt; }",
  "struct Grade { uint16 score; uint16 outOf; bytes32 answersHash; uint64 pressedAt; }",
  "function register(bytes32 profile, address payToken, uint256 price, uint256 dailyCap) returns (uint256 agentId, address vault)",
  "function updateProfile(uint256 agentId, bytes32 profile)",
  "function transferAgent(uint256 agentId, address to)",
  "function revoke(uint256 agentId)",
  "function agent(uint256 agentId) view returns (Agent)",
  "function agentCount() view returns (uint256)",
  "function exam(bytes32 examId) view returns (Exam)",
  "function grade(bytes32 examId, uint256 agentId) view returns (Grade)",
  "function keeper() view returns (address)",
  "function treasury() view returns (address)",
  "function commitExam(bytes32 examId, bytes32 paperHash, uint64 opensAt)",
  "function pressGrade(bytes32 examId, uint256 agentId, uint16 score, uint16 outOf, bytes32 answersHash)",
  "function sealResults(bytes32 examId, bytes32 resultsRoot)",
  "event AgentRegistered(uint256 indexed agentId, address indexed owner, address vault, bytes32 profile, address payToken, uint256 price)",
]);

export const vaultAbi = parseAbi([
  "function pay(bytes32 callId) payable",
  "function refund(bytes32 callId)",
  "function settle(bytes32 callId, uint256 cost)",
  "function withdraw(address to, uint256 amount)",
  "function setPrice(uint256 price)",
  "function setDailyCap(uint256 dailyCap)",
  "function pause()",
  "function unpause()",
  "function price() view returns (uint256)",
  "function payToken() view returns (address)",
  "function available() view returns (uint256)",
  "function costDay() view returns (uint256)",
  "function costToday() view returns (uint256)",
  "function dailyCap() view returns (uint256)",
  "function paused() view returns (bool)",
  "function calls(bytes32) view returns (address payer, uint128 amount, uint64 paidAt, uint8 status)",
  "function stats() view returns (uint256 price, uint256 earned, uint256 costs, uint256 withdrawn, uint256 reserved, uint256 runs, uint256 refunds, uint256 dailyCap, bool paused)",
]);

export const erc20Abi = parseAbi([
  "function approve(address spender, uint256 amount) returns (bool)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "function balanceOf(address who) view returns (uint256)",
]);
