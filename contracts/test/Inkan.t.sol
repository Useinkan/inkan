// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Test} from "forge-std/Test.sol";
import {InkanRegistry} from "../src/InkanRegistry.sol";
import {AgentVault} from "../src/AgentVault.sol";

contract MockUSD {
    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;

    function mint(address to, uint256 a) external {
        balanceOf[to] += a;
    }

    function approve(address s, uint256 a) external returns (bool) {
        allowance[msg.sender][s] = a;
        return true;
    }

    function transfer(address to, uint256 a) external returns (bool) {
        balanceOf[msg.sender] -= a;
        balanceOf[to] += a;
        return true;
    }

    function transferFrom(address f, address to, uint256 a) external returns (bool) {
        allowance[f][msg.sender] -= a;
        balanceOf[f] -= a;
        balanceOf[to] += a;
        return true;
    }
}

contract InkanTest is Test {
    InkanRegistry reg;
    MockUSD usd;
    address owner = address(0xA11CE);
    address keeper = address(0xBEEF);
    address treasury = address(0x7EA5);
    address maker = address(0x1111);
    address customer = address(0x2222);
    address stranger = address(0x3333);

    function setUp() public {
        vm.warp(1_800_000_000);
        reg = new InkanRegistry(owner, keeper, treasury);
        usd = new MockUSD();
        usd.mint(customer, 1_000e6);
        vm.deal(customer, 100 ether);
    }

    function _registerUsd() internal returns (uint256 id, AgentVault v) {
        vm.prank(maker);
        (uint256 agentId, address vault) = reg.register(keccak256("profile"), address(usd), 1e6, 5e6);
        return (agentId, AgentVault(vault));
    }

    function _pay(AgentVault v, bytes32 callId) internal {
        vm.startPrank(customer);
        usd.approve(address(v), 1e6);
        v.pay(callId);
        vm.stopPrank();
    }

    // ------------------------------------------------------------ registry

    function test_register_opens_vault() public {
        (uint256 id, AgentVault v) = _registerUsd();
        assertEq(id, 1);
        assertEq(reg.agentCount(), 1);
        assertEq(reg.agentOwner(1), maker);
        assertEq(address(v.registry()), address(reg));
        assertEq(v.agentId(), 1);
        assertEq(v.price(), 1e6);
        assertEq(reg.agent(1).vault, address(v));
    }

    function test_vault_cannot_be_deployed_outside_registry() public {
        vm.expectRevert(AgentVault.NotRegistry.selector);
        new AgentVault(address(reg), 1, address(0), 1, 1);
    }

    function test_unknown_agent_reverts() public {
        vm.expectRevert(InkanRegistry.UnknownAgent.selector);
        reg.agent(0);
        vm.expectRevert(InkanRegistry.UnknownAgent.selector);
        reg.agent(5);
    }

    function test_only_owner_updates_profile_and_transfers() public {
        _registerUsd();
        vm.prank(stranger);
        vm.expectRevert(InkanRegistry.NotAgentOwner.selector);
        reg.updateProfile(1, bytes32("x"));

        vm.prank(maker);
        reg.transferAgent(1, stranger);
        assertEq(reg.agentOwner(1), stranger);

        vm.prank(maker);
        vm.expectRevert(InkanRegistry.NotAgentOwner.selector);
        reg.updateProfile(1, bytes32("x"));
    }

    function test_revoke_is_final() public {
        (, AgentVault v) = _registerUsd();
        vm.prank(maker);
        reg.revoke(1);
        assertTrue(reg.isRevoked(1));

        vm.startPrank(customer);
        usd.approve(address(v), 1e6);
        vm.expectRevert(AgentVault.IsRevoked.selector);
        v.pay(bytes32("c1"));
        vm.stopPrank();

        vm.prank(maker);
        vm.expectRevert(InkanRegistry.AgentIsRevoked.selector);
        reg.transferAgent(1, stranger);

        vm.prank(maker);
        vm.expectRevert(AgentVault.IsRevoked.selector);
        v.unpause();
    }

    // ------------------------------------------------------------ vault: pay / settle / refund

    function test_pay_settle_counts_income_cost_profit() public {
        (, AgentVault v) = _registerUsd();
        _pay(v, bytes32("c1"));
        assertEq(v.reserved(), 1e6);

        vm.prank(keeper);
        v.settle(bytes32("c1"), 300_000);

        assertEq(v.earned(), 1e6);
        assertEq(v.costs(), 300_000);
        assertEq(v.profit(), 700_000);
        assertEq(v.reserved(), 0);
        assertEq(v.runs(), 1);
        assertEq(usd.balanceOf(treasury), 300_000);
        assertEq(usd.balanceOf(address(v)), 700_000);
    }

    function test_settle_only_keeper_and_once() public {
        (, AgentVault v) = _registerUsd();
        _pay(v, bytes32("c1"));
        vm.prank(stranger);
        vm.expectRevert(AgentVault.NotKeeper.selector);
        v.settle(bytes32("c1"), 0);

        vm.prank(keeper);
        v.settle(bytes32("c1"), 0);
        vm.prank(keeper);
        vm.expectRevert(AgentVault.NotHeld.selector);
        v.settle(bytes32("c1"), 0);
    }

    function test_cost_never_above_payment() public {
        (, AgentVault v) = _registerUsd();
        _pay(v, bytes32("c1"));
        vm.prank(keeper);
        vm.expectRevert(AgentVault.CostTooHigh.selector);
        v.settle(bytes32("c1"), 1e6 + 1);
    }

    function test_daily_cap_and_reset() public {
        (, AgentVault v) = _registerUsd(); // cap 5e6, price 1e6
        for (uint256 i; i < 6; i++) {
            _pay(v, bytes32(i + 1));
        }
        for (uint256 i; i < 5; i++) {
            vm.prank(keeper);
            v.settle(bytes32(i + 1), 1e6);
        }
        vm.prank(keeper);
        vm.expectRevert(AgentVault.OverDailyCap.selector);
        v.settle(bytes32(uint256(6)), 1);

        vm.warp(block.timestamp + 1 days);
        vm.prank(keeper);
        v.settle(bytes32(uint256(6)), 1e6);
        assertEq(v.runs(), 6);
    }

    function test_call_id_cannot_repeat() public {
        (, AgentVault v) = _registerUsd();
        _pay(v, bytes32("c1"));
        vm.startPrank(customer);
        usd.approve(address(v), 1e6);
        vm.expectRevert(AgentVault.CallExists.selector);
        v.pay(bytes32("c1"));
        vm.stopPrank();
    }

    function test_payer_refund_after_timeout() public {
        (, AgentVault v) = _registerUsd();
        _pay(v, bytes32("c1"));
        vm.prank(customer);
        vm.expectRevert(AgentVault.TooEarly.selector);
        v.refund(bytes32("c1"));

        vm.prank(stranger);
        vm.expectRevert(AgentVault.NotPayer.selector);
        v.refund(bytes32("c1"));

        vm.warp(block.timestamp + 1 hours);
        vm.prank(customer);
        v.refund(bytes32("c1"));
        assertEq(usd.balanceOf(customer), 1_000e6);
        assertEq(v.reserved(), 0);
        assertEq(v.refunds(), 1);

        vm.prank(keeper);
        vm.expectRevert(AgentVault.NotHeld.selector);
        v.settle(bytes32("c1"), 0);
    }

    function test_keeper_refund_any_time() public {
        (, AgentVault v) = _registerUsd();
        _pay(v, bytes32("c1"));
        vm.prank(keeper);
        v.refund(bytes32("c1"));
        assertEq(usd.balanceOf(customer), 1_000e6);
    }

    // ------------------------------------------------------------ vault: owner

    function test_withdraw_only_profit() public {
        (, AgentVault v) = _registerUsd();
        _pay(v, bytes32("c1"));
        _pay(v, bytes32("c2")); // held, must stay untouched
        vm.prank(keeper);
        v.settle(bytes32("c1"), 400_000);

        vm.prank(stranger);
        vm.expectRevert(AgentVault.NotAgentOwner.selector);
        v.withdraw(stranger, 1);

        vm.prank(maker);
        vm.expectRevert(AgentVault.OverAvailable.selector);
        v.withdraw(maker, 600_001);

        vm.prank(maker);
        v.withdraw(maker, 600_000);
        assertEq(usd.balanceOf(maker), 600_000);
        assertEq(v.available(), 0);
        assertEq(usd.balanceOf(address(v)), 1e6); // the held payment
    }

    function test_new_owner_takes_profit_after_transfer() public {
        (, AgentVault v) = _registerUsd();
        _pay(v, bytes32("c1"));
        vm.prank(keeper);
        v.settle(bytes32("c1"), 0);
        vm.prank(maker);
        reg.transferAgent(1, stranger);

        vm.prank(maker);
        vm.expectRevert(AgentVault.NotAgentOwner.selector);
        v.withdraw(maker, 1);
        vm.prank(stranger);
        v.withdraw(stranger, 1e6);
        assertEq(usd.balanceOf(stranger), 1e6);
    }

    function test_kill_switch() public {
        (, AgentVault v) = _registerUsd();
        vm.prank(maker);
        v.pause();
        vm.startPrank(customer);
        usd.approve(address(v), 1e6);
        vm.expectRevert(AgentVault.IsPaused.selector);
        v.pay(bytes32("c1"));
        vm.stopPrank();

        vm.prank(maker);
        v.unpause();
        _pay(v, bytes32("c1"));
    }

    function test_keeper_pause_owner_unpause() public {
        (, AgentVault v) = _registerUsd();
        vm.prank(keeper);
        v.keeperPause();
        assertTrue(v.paused());
        vm.prank(keeper);
        vm.expectRevert(AgentVault.NotAgentOwner.selector);
        v.unpause();
        vm.prank(maker);
        v.unpause();
        assertFalse(v.paused());
    }

    function test_native_coin_vault() public {
        vm.prank(maker);
        (, address va) = reg.register(keccak256("p"), address(0), 0.01 ether, 1 ether);
        AgentVault v = AgentVault(va);

        vm.prank(customer);
        vm.expectRevert(AgentVault.WrongAmount.selector);
        v.pay{value: 0.02 ether}(bytes32("n1"));

        vm.prank(customer);
        v.pay{value: 0.01 ether}(bytes32("n1"));
        vm.prank(keeper);
        v.settle(bytes32("n1"), 0.004 ether);
        assertEq(treasury.balance, 0.004 ether);

        vm.prank(maker);
        v.withdraw(maker, 0.006 ether);
        assertEq(maker.balance, 0.006 ether);
    }

    // ------------------------------------------------------------ exams

    bytes32 constant EXAM = keccak256("2026-W49");

    function _commit() internal {
        vm.prank(keeper);
        reg.commitExam(EXAM, keccak256("paper"), uint64(block.timestamp + 1 days));
    }

    function test_exam_commit_rules() public {
        vm.prank(stranger);
        vm.expectRevert(InkanRegistry.NotKeeper.selector);
        reg.commitExam(EXAM, bytes32("p"), uint64(block.timestamp + 1));

        vm.prank(keeper);
        vm.expectRevert(InkanRegistry.OpensInPast.selector);
        reg.commitExam(EXAM, bytes32("p"), uint64(block.timestamp));

        _commit();
        vm.prank(keeper);
        vm.expectRevert(InkanRegistry.ExamExists.selector);
        reg.commitExam(EXAM, bytes32("other"), uint64(block.timestamp + 2 days));
        assertEq(reg.exam(EXAM).paperHash, keccak256("paper"));
    }

    function test_grades_only_after_open_once_and_before_seal() public {
        _registerUsd();
        _commit();

        vm.prank(keeper);
        vm.expectRevert(InkanRegistry.ExamNotOpen.selector);
        reg.pressGrade(EXAM, 1, 20, 30, bytes32("a"));

        vm.warp(block.timestamp + 1 days);
        vm.prank(keeper);
        vm.expectRevert(InkanRegistry.BadScore.selector);
        reg.pressGrade(EXAM, 1, 31, 30, bytes32("a"));

        vm.prank(keeper);
        reg.pressGrade(EXAM, 1, 24, 30, bytes32("a"));
        assertEq(reg.grade(EXAM, 1).score, 24);

        vm.prank(keeper);
        vm.expectRevert(InkanRegistry.AlreadyGraded.selector);
        reg.pressGrade(EXAM, 1, 30, 30, bytes32("b"));

        vm.prank(keeper);
        reg.sealResults(EXAM, bytes32("root"));
        assertEq(reg.exam(EXAM).resultsRoot, bytes32("root"));

        vm.prank(maker);
        reg.register(keccak256("p2"), address(0), 1, 1);
        vm.prank(keeper);
        vm.expectRevert(InkanRegistry.AlreadySealed.selector);
        reg.pressGrade(EXAM, 2, 1, 30, bytes32("c"));

        vm.prank(keeper);
        vm.expectRevert(InkanRegistry.AlreadySealed.selector);
        reg.sealResults(EXAM, bytes32("again"));
    }

    function test_grade_unknown_exam_or_agent() public {
        vm.prank(keeper);
        vm.expectRevert(InkanRegistry.UnknownExam.selector);
        reg.pressGrade(EXAM, 1, 1, 1, bytes32(0));

        _commit();
        vm.warp(block.timestamp + 1 days);
        vm.prank(keeper);
        vm.expectRevert(InkanRegistry.UnknownAgent.selector);
        reg.pressGrade(EXAM, 9, 1, 1, bytes32(0));
    }

    // ------------------------------------------------------------ admin

    function test_admin_rotation() public {
        vm.prank(stranger);
        vm.expectRevert(InkanRegistry.NotOwner.selector);
        reg.setKeeper(stranger);

        vm.prank(owner);
        reg.setKeeper(stranger);
        assertEq(reg.keeper(), stranger);

        vm.prank(owner);
        reg.transferOwnership(stranger);
        vm.prank(stranger);
        reg.acceptOwnership();
        assertEq(reg.owner(), stranger);
    }
}
