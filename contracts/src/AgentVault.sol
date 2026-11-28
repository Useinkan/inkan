// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

interface IInkanRegistry {
    function agentOwner(uint256 agentId) external view returns (address);
    function isRevoked(uint256 agentId) external view returns (bool);
    function keeper() external view returns (address);
    function treasury() external view returns (address);
}

interface IERC20Min {
    function transfer(address to, uint256 amount) external returns (bool);
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
    function balanceOf(address who) external view returns (uint256);
}

/// @title AgentVault
/// @notice One agent's till. Customers pay it directly. A payment is held until its run is settled or
///         refunded, so income, run cost and profit are counted by this contract and nobody types them.
contract AgentVault {
    uint64 public constant REFUND_AFTER = 1 hours;

    enum Status {
        None,
        Held,
        Settled,
        Refunded
    }

    struct Call {
        address payer;
        uint128 amount;
        uint64 paidAt;
        Status status;
    }

    IInkanRegistry public immutable registry;
    uint256 public immutable agentId;
    address public immutable payToken; // address(0) = native coin

    uint256 public price;
    uint256 public dailyCap; // most run cost this vault may pay out in one UTC day
    bool public paused;

    uint256 public earned; // sum of settled payments
    uint256 public costs; // sum of run costs paid to the treasury
    uint256 public withdrawn; // profit taken by the owner
    uint256 public reserved; // payments held, not yet settled or refunded
    uint256 public runs; // settled calls
    uint256 public refunds; // refunded calls

    uint256 public costDay;
    uint256 public costToday;

    mapping(bytes32 => Call) public calls;

    uint256 private _lock = 1;

    event Paid(bytes32 indexed callId, address indexed payer, uint256 amount);
    event Settled(bytes32 indexed callId, uint256 amount, uint256 cost);
    event Refunded(bytes32 indexed callId, address indexed payer, uint256 amount);
    event Withdrawn(address indexed to, uint256 amount);
    event PriceChanged(uint256 price);
    event DailyCapChanged(uint256 dailyCap);
    event Paused(address by);
    event Unpaused();

    error NotAgentOwner();
    error NotKeeper();
    error NotRegistry();
    error IsPaused();
    error IsRevoked();
    error CallExists();
    error NotHeld();
    error WrongAmount();
    error CostTooHigh();
    error OverDailyCap();
    error TooEarly();
    error NotPayer();
    error OverAvailable();
    error TransferFailed();
    error Reentrant();

    constructor(address registry_, uint256 agentId_, address payToken_, uint256 price_, uint256 dailyCap_) {
        registry = IInkanRegistry(registry_);
        agentId = agentId_;
        payToken = payToken_;
        price = price_;
        dailyCap = dailyCap_;
        if (msg.sender != registry_) revert NotRegistry();
    }

    modifier nonReentrant() {
        if (_lock != 1) revert Reentrant();
        _lock = 2;
        _;
        _lock = 1;
    }

    modifier onlyAgentOwner() {
        if (msg.sender != registry.agentOwner(agentId)) revert NotAgentOwner();
        _;
    }

    modifier onlyKeeper() {
        if (msg.sender != registry.keeper()) revert NotKeeper();
        _;
    }

    // ------------------------------------------------------------------ customers

    /// @notice Pay for one call. The payment is held until the run is settled or refunded.
    function pay(bytes32 callId) external payable nonReentrant {
        if (paused) revert IsPaused();
        if (registry.isRevoked(agentId)) revert IsRevoked();
        if (calls[callId].status != Status.None) revert CallExists();
        uint256 amount = price;

        if (payToken == address(0)) {
            if (msg.value != amount) revert WrongAmount();
        } else {
            if (msg.value != 0) revert WrongAmount();
            uint256 before = IERC20Min(payToken).balanceOf(address(this));
            _safeTransferFrom(msg.sender, amount);
            if (IERC20Min(payToken).balanceOf(address(this)) - before != amount) revert WrongAmount();
        }

        calls[callId] =
            Call({payer: msg.sender, amount: uint128(amount), paidAt: uint64(block.timestamp), status: Status.Held});
        reserved += amount;
        emit Paid(callId, msg.sender, amount);
    }

    /// @notice Take a held payment back: the keeper may refund any time (a failed run),
    ///         the payer may after REFUND_AFTER if the run was never settled.
    function refund(bytes32 callId) external nonReentrant {
        Call storage c = calls[callId];
        if (c.status != Status.Held) revert NotHeld();
        if (msg.sender != registry.keeper()) {
            if (msg.sender != c.payer) revert NotPayer();
            if (block.timestamp < c.paidAt + REFUND_AFTER) revert TooEarly();
        }
        c.status = Status.Refunded;
        uint256 amount = c.amount;
        reserved -= amount;
        refunds += 1;
        _send(c.payer, amount);
        emit Refunded(callId, c.payer, amount);
    }

    // ------------------------------------------------------------------ keeper

    /// @notice Settle a held call after its run: the payment becomes income and the run cost
    ///         goes to the treasury. One run can never cost more than it earned, and each UTC day
    ///         has a ceiling set by the owner.
    function settle(bytes32 callId, uint256 cost) external onlyKeeper nonReentrant {
        Call storage c = calls[callId];
        if (c.status != Status.Held) revert NotHeld();
        uint256 amount = c.amount;
        if (cost > amount) revert CostTooHigh();

        uint256 day = block.timestamp / 1 days;
        if (day != costDay) {
            costDay = day;
            costToday = 0;
        }
        if (costToday + cost > dailyCap) revert OverDailyCap();
        costToday += cost;

        c.status = Status.Settled;
        reserved -= amount;
        earned += amount;
        costs += cost;
        runs += 1;
        if (cost > 0) _send(registry.treasury(), cost);
        emit Settled(callId, amount, cost);
    }

    /// @notice Emergency stop by the keeper. Only the owner can start the vault again.
    function keeperPause() external onlyKeeper {
        paused = true;
        emit Paused(msg.sender);
    }

    // ------------------------------------------------------------------ owner

    function withdraw(address to, uint256 amount) external onlyAgentOwner nonReentrant {
        if (amount > available()) revert OverAvailable();
        withdrawn += amount;
        _send(to, amount);
        emit Withdrawn(to, amount);
    }

    function setPrice(uint256 price_) external onlyAgentOwner {
        if (registry.isRevoked(agentId)) revert IsRevoked();
        price = price_;
        emit PriceChanged(price_);
    }

    function setDailyCap(uint256 dailyCap_) external onlyAgentOwner {
        dailyCap = dailyCap_;
        emit DailyCapChanged(dailyCap_);
    }

    /// @notice The kill switch: no new payments until the owner unpauses.
    function pause() external onlyAgentOwner {
        paused = true;
        emit Paused(msg.sender);
    }

    function unpause() external onlyAgentOwner {
        if (registry.isRevoked(agentId)) revert IsRevoked();
        paused = false;
        emit Unpaused();
    }

    // ------------------------------------------------------------------ views

    function profit() public view returns (uint256) {
        return earned - costs;
    }

    function available() public view returns (uint256) {
        return earned - costs - withdrawn;
    }

    /// @notice Everything the report card reads, in one call.
    function stats()
        external
        view
        returns (
            uint256 price_,
            uint256 earned_,
            uint256 costs_,
            uint256 withdrawn_,
            uint256 reserved_,
            uint256 runs_,
            uint256 refunds_,
            uint256 dailyCap_,
            bool paused_
        )
    {
        return (price, earned, costs, withdrawn, reserved, runs, refunds, dailyCap, paused);
    }

    // ------------------------------------------------------------------ internal

    function _send(address to, uint256 amount) internal {
        if (payToken == address(0)) {
            (bool ok,) = to.call{value: amount}("");
            if (!ok) revert TransferFailed();
        } else {
            (bool ok, bytes memory data) =
                payToken.call(abi.encodeWithSelector(IERC20Min.transfer.selector, to, amount));
            if (!ok || (data.length != 0 && !abi.decode(data, (bool)))) revert TransferFailed();
        }
    }

    function _safeTransferFrom(address from, uint256 amount) internal {
        (bool ok, bytes memory data) = payToken.call(
            abi.encodeWithSelector(IERC20Min.transferFrom.selector, from, address(this), amount)
        );
        if (!ok || (data.length != 0 && !abi.decode(data, (bool)))) revert TransferFailed();
    }
}
