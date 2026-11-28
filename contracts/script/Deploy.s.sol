// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Script, console} from "forge-std/Script.sol";
import {InkanRegistry} from "../src/InkanRegistry.sol";

/// Same registry on both chains:
///   OWNER=0x.. KEEPER=0x.. TREASURY=0x.. forge script script/Deploy.s.sol --rpc-url <robinhood|elysium> --broadcast --interactives 1
contract Deploy is Script {
    function run() external returns (InkanRegistry reg) {
        address owner = vm.envAddress("OWNER");
        address keeper = vm.envAddress("KEEPER");
        address treasury = vm.envAddress("TREASURY");
        vm.startBroadcast();
        reg = new InkanRegistry(owner, keeper, treasury);
        vm.stopBroadcast();
        console.log("InkanRegistry", address(reg), "chain", block.chainid);
    }
}
