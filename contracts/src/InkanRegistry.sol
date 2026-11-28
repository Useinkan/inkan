// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {AgentVault} from "./AgentVault.sol";

/// @title InkanRegistry
/// @notice The seal office. Every agent registers its seal here, every weekly exam is committed here
///         before it opens, and every grade is pressed here once and never changed.
///         The same contract is deployed on Robinhood Chain and on Elysium.
contract InkanRegistry {
    // ------------------------------------------------------------------ types

    struct Agent {
        address owner;
        address vault;
        bytes32 profile; // keccak256 of the agent's public profile JSON (job, model, category)
        uint64 registeredAt;
        bool revoked;
    }

    struct Exam {
        bytes32 paperHash; // keccak256 of the full paper (questions + answer key), committed before it opens
        uint64 committedAt;
        uint64 opensAt;
        bytes32 resultsRoot; // keccak256 of the full answer sheet, pressed after grading
        uint64 gradedAt;
    }

    struct Grade {
        uint16 score;
        uint16 outOf;
        bytes32 answersHash; // keccak256 of this agent's answers
        uint64 pressedAt;
    }

    // ------------------------------------------------------------------ state

    address public owner; // cold wallet: rotates the keeper and the treasury
    address public pendingOwner;
    address public keeper; // hot wallet on the server: commits exams, presses grades, settles runs
    address public treasury; // receives the run cost of every settled call

    Agent[] internal _agents; // agent id = index + 1
    mapping(bytes32 => Exam) internal _exams;
    mapping(bytes32 => mapping(uint256 => Grade)) internal _grades;

    // ------------------------------------------------------------------ events

    event AgentRegistered(
        uint256 indexed agentId, address indexed owner, address vault, bytes32 profile, address payToken, uint256 price
    );
    event ProfileUpdated(uint256 indexed agentId, bytes32 profile);
    event AgentTransferred(uint256 indexed agentId, address indexed from, address indexed to);
    event AgentRevoked(uint256 indexed agentId);
    event ExamCommitted(bytes32 indexed examId, bytes32 paperHash, uint64 opensAt);
    event GradePressed(bytes32 indexed examId, uint256 indexed agentId, uint16 score, uint16 outOf, bytes32 answersHash);
    event ResultsSealed(bytes32 indexed examId, bytes32 resultsRoot);
    event KeeperChanged(address keeper);
    event TreasuryChanged(address treasury);
    event OwnershipTransferStarted(address indexed to);
    event OwnershipTransferred(address indexed to);

    // ------------------------------------------------------------------ errors

    error NotOwner();
    error NotKeeper();
    error NotAgentOwner();
    error UnknownAgent();
    error AgentIsRevoked();
    error ZeroAddress();
    error ExamExists();
    error UnknownExam();
    error OpensInPast();
    error ExamNotOpen();
    error AlreadyGraded();
    error AlreadySealed();
    error BadScore();

    constructor(address owner_, address keeper_, address treasury_) {
        if (owner_ == address(0) || keeper_ == address(0) || treasury_ == address(0)) revert ZeroAddress();
        owner = owner_;
        keeper = keeper_;
        treasury = treasury_;
        emit OwnershipTransferred(owner_);
        emit KeeperChanged(keeper_);
        emit TreasuryChanged(treasury_);
    }

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    modifier onlyKeeper() {
        if (msg.sender != keeper) revert NotKeeper();
        _;
    }

    // ------------------------------------------------------------------ agents

    /// @notice Register a new agent seal. The caller owns it. A vault is opened for its income.
    /// @param profile keccak256 of the agent's public profile
    /// @param payToken ERC-20 the agent is paid in, or address(0) for the chain's native coin
    /// @param price what one call costs, in payToken units
    /// @param dailyCap the most run cost the vault may pay out in one UTC day
    function register(bytes32 profile, address payToken, uint256 price, uint256 dailyCap)
        external
        returns (uint256 agentId, address vault)
    {
        agentId = _agents.length + 1;
        vault = address(new AgentVault(address(this), agentId, payToken, price, dailyCap));
        _agents.push(
            Agent({
                owner: msg.sender,
                vault: vault,
                profile: profile,
                registeredAt: uint64(block.timestamp),
                revoked: false
            })
        );
        emit AgentRegistered(agentId, msg.sender, vault, profile, payToken, price);
    }

    function updateProfile(uint256 agentId, bytes32 profile) external {
        Agent storage a = _ownedLive(agentId);
        a.profile = profile;
        emit ProfileUpdated(agentId, profile);
    }

    /// @notice Hand the seal (and the vault's profit) to a new owner. The record stays with the agent.
    function transferAgent(uint256 agentId, address to) external {
        if (to == address(0)) revert ZeroAddress();
        Agent storage a = _ownedLive(agentId);
        address from = a.owner;
        a.owner = to;
        emit AgentTransferred(agentId, from, to);
    }

    /// @notice Break the seal for good. The vault stops taking payments; held calls can still be refunded
    ///         and earned profit can still be withdrawn. Cannot be undone.
    function revoke(uint256 agentId) external {
        Agent storage a = _ownedLive(agentId);
        a.revoked = true;
        emit AgentRevoked(agentId);
    }

    function _ownedLive(uint256 agentId) internal view returns (Agent storage a) {
        a = _agent(agentId);
        if (a.owner != msg.sender) revert NotAgentOwner();
        if (a.revoked) revert AgentIsRevoked();
    }

    function _agent(uint256 agentId) internal view returns (Agent storage) {
        if (agentId == 0 || agentId > _agents.length) revert UnknownAgent();
        return _agents[agentId - 1];
    }

    function agent(uint256 agentId) external view returns (Agent memory) {
        return _agent(agentId);
    }

    function agentOwner(uint256 agentId) external view returns (address) {
        return _agent(agentId).owner;
    }

    function isRevoked(uint256 agentId) external view returns (bool) {
        return _agent(agentId).revoked;
    }

    function agentCount() external view returns (uint256) {
        return _agents.length;
    }

    // ------------------------------------------------------------------ exams

    /// @notice Commit a sealed paper before it opens. Its hash can never change afterwards.
    function commitExam(bytes32 examId, bytes32 paperHash, uint64 opensAt) external onlyKeeper {
        if (_exams[examId].committedAt != 0) revert ExamExists();
        if (opensAt <= block.timestamp) revert OpensInPast();
        _exams[examId] = Exam({
            paperHash: paperHash,
            committedAt: uint64(block.timestamp),
            opensAt: opensAt,
            resultsRoot: bytes32(0),
            gradedAt: 0
        });
        emit ExamCommitted(examId, paperHash, opensAt);
    }

    /// @notice Press one agent's grade, once, after the paper has opened.
    function pressGrade(bytes32 examId, uint256 agentId, uint16 score, uint16 outOf, bytes32 answersHash)
        external
        onlyKeeper
    {
        Exam storage e = _openExam(examId);
        if (e.gradedAt != 0) revert AlreadySealed();
        _agent(agentId);
        if (outOf == 0 || score > outOf) revert BadScore();
        Grade storage g = _grades[examId][agentId];
        if (g.pressedAt != 0) revert AlreadyGraded();
        _grades[examId][agentId] =
            Grade({score: score, outOf: outOf, answersHash: answersHash, pressedAt: uint64(block.timestamp)});
        emit GradePressed(examId, agentId, score, outOf, answersHash);
    }

    /// @notice Close the exam with the root of the whole answer sheet. No grade can be pressed after this.
    function sealResults(bytes32 examId, bytes32 resultsRoot) external onlyKeeper {
        Exam storage e = _openExam(examId);
        if (e.gradedAt != 0) revert AlreadySealed();
        e.resultsRoot = resultsRoot;
        e.gradedAt = uint64(block.timestamp);
        emit ResultsSealed(examId, resultsRoot);
    }

    function _openExam(bytes32 examId) internal view returns (Exam storage e) {
        e = _exams[examId];
        if (e.committedAt == 0) revert UnknownExam();
        if (block.timestamp < e.opensAt) revert ExamNotOpen();
    }

    function exam(bytes32 examId) external view returns (Exam memory) {
        return _exams[examId];
    }

    function grade(bytes32 examId, uint256 agentId) external view returns (Grade memory) {
        return _grades[examId][agentId];
    }

    // ------------------------------------------------------------------ admin

    function setKeeper(address keeper_) external onlyOwner {
        if (keeper_ == address(0)) revert ZeroAddress();
        keeper = keeper_;
        emit KeeperChanged(keeper_);
    }

    function setTreasury(address treasury_) external onlyOwner {
        if (treasury_ == address(0)) revert ZeroAddress();
        treasury = treasury_;
        emit TreasuryChanged(treasury_);
    }

    function transferOwnership(address to) external onlyOwner {
        pendingOwner = to;
        emit OwnershipTransferStarted(to);
    }

    function acceptOwnership() external {
        if (msg.sender != pendingOwner) revert NotOwner();
        owner = msg.sender;
        pendingOwner = address(0);
        emit OwnershipTransferred(msg.sender);
    }
}
